/**
 * Learn's server data. The generated client (src/lib/api/schema.d.ts) doesn't know the
 * Learn routes yet, so requests go through a small typed fetch that behaves like
 * `unwrap`: same base URL and cookies, and every failure becomes an `ApiError` with the
 * backend's plain message.
 */
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import type { Task } from "@/features/tasks/api";
import { useResumableTask } from "@/features/tasks/useResumableTask";
import { ApiError } from "@/lib/api/client";
import { useLiveEvent } from "@/lib/events";
import type {
  EarlierPosts,
  Edition,
  LearnNews,
  LearnSettings,
  LearnSettingsUpdate,
  Piece,
  Post,
  ProfessionGroup,
  RefreshResult,
  SavedPosts,
} from "./types";
import { refreshLine } from "./words";

const BASE = "/api/v1/learn";

export const TODAY_POLL_MS = 3000;
export const PIECE_POLL_MS = 1500;

export const learnKeys = {
  all: ["learn"] as const,
  today: ["learn", "today"] as const,
  news: ["learn", "news"] as const,
  saved: ["learn", "saved"] as const,
  earlier: ["learn", "earlier"] as const,
  groups: ["learn", "groups"] as const,
  piece: (id: string) => ["learn", "piece", id] as const,
};

/**
 * A new address for the audio, so browsers drop copies they were told to keep for a day
 * (the fast reading of code-like words). The server now has them check back every play,
 * so this needn't change again when the reading improves.
 */
const AUDIO_VERSION = "v=2";
/** The summary read aloud (title first), in the person's depth and language. */
export const postAudioUrl = (postId: string) =>
  `${BASE}/posts/${postId}/audio?${AUDIO_VERSION}`;
/** A ready explainer read aloud. */
export const pieceAudioUrl = (pieceId: string) =>
  `${BASE}/pieces/${pieceId}/audio?${AUDIO_VERSION}`;
/** A post's explainer, on its own page. */
export const piecePath = (postId: string) => `/daily-read/${postId}/explainer`;

interface ErrorBody {
  error?: { code?: string; message?: string; details?: unknown };
}

/** One request to a Learn route: JSON in, JSON (or nothing, for 204) out. */
export async function learnFetch<T>(
  path: string,
  init: { method?: "GET" | "PUT" | "POST" | "DELETE"; body?: unknown } = {},
): Promise<T> {
  const hasBody = init.body !== undefined;
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method: init.method ?? "GET",
      credentials: "include",
      headers: hasBody ? { "Content-Type": "application/json" } : undefined,
      body: hasBody ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      "network_error",
      "Can't reach Tailr. Check your connection and try again.",
    );
  }
  if (response.ok) {
    const text = response.status === 204 ? "" : await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }
  const body = (await response.json().catch(() => ({}))) as ErrorBody;
  throw new ApiError(
    response.status,
    body.error?.code ?? "http_error",
    body.error?.message ?? "Something went wrong. Try again.",
    body.error?.details,
  );
}

/** Poll every 3 s while today's edition is being put together; otherwise stop. */
export function todayPollMs(edition: Edition | undefined): number | false {
  return edition?.state === "building" ? TODAY_POLL_MS : false;
}

/** Poll every 1.5 s while an explainer is being written; otherwise stop. */
export function piecePollMs(piece: Piece | undefined): number | false {
  return piece?.status === "writing" ? PIECE_POLL_MS : false;
}

/** Today's edition without one post (after "Not for me"). */
export function withoutPost(edition: Edition, postId: string): Edition {
  return { ...edition, posts: edition.posts.filter((p) => p.id !== postId) };
}

/** A post's Saved mark, changed wherever it appears in a list. */
export function markSaved(posts: Post[], postId: string, saved: boolean) {
  return posts.map((p) => (p.id === postId ? { ...p, saved } : p));
}

/** A post's Read mark, set wherever it appears in a list. */
export function markRead(posts: Post[], postId: string): Post[] {
  return posts.map((p) => (p.id === postId ? { ...p, read: true } : p));
}

export function markUnread(posts: Post[], postId: string): Post[] {
  return posts.map((p) => (p.id === postId ? { ...p, read: false } : p));
}

/**
 * Today in brief after reading a post: one fewer unread when it's today's and wasn't read.
 * `todays` is the post as today's edition has it (Home lists only three of them).
 */
export function newsAfterRead(
  news: LearnNews,
  postId: string,
  todays: Post | undefined,
): LearnNews {
  const post = todays ?? news.posts.find((p) => p.id === postId);
  const counted = post !== undefined && !post.read;
  return {
    ...news,
    unread: counted ? Math.max(0, news.unread - 1) : news.unread,
    posts: markRead(news.posts, postId),
  };
}

/** Saved posts after saving (newest first) or un-saving one. Un-saved posts stay, marked,
 * so an undo can bring them back in place; the list hides them. */
export function savedWith(list: SavedPosts, post: Post, saved: boolean) {
  const known = list.posts.some((p) => p.id === post.id);
  return {
    posts: known
      ? markSaved(list.posts, post.id, saved)
      : saved
        ? [{ ...post, saved: true }, ...list.posts]
        : list.posts,
  };
}

/** The pages of earlier posts loaded so far. */
export type EarlierPages = InfiniteData<EarlierPosts, string | null>;

/** Every loaded page of earlier posts, each list changed the same way. */
export function earlierWith(
  earlier: EarlierPages | undefined,
  change: (posts: Post[]) => Post[],
): EarlierPages | undefined {
  if (!earlier) return earlier;
  return {
    ...earlier,
    pages: earlier.pages.map((page) => ({
      ...page,
      posts: change(page.posts),
    })),
  };
}

/** Today's edition. A big update arriving (its notification) shows without a reload. */
export function useLearnToday() {
  const client = useQueryClient();
  useLiveEvent<{ kind?: string }>("notification", (event) => {
    if (event.data.kind?.startsWith("learn."))
      void client.invalidateQueries({ queryKey: learnKeys.today });
  });
  return useQuery({
    queryKey: learnKeys.today,
    queryFn: () => learnFetch<Edition>("/today"),
    refetchInterval: (query) => todayPollMs(query.state.data),
  });
}

/** Try again after today's edition couldn't be put together. It builds in the background,
 * and the page follows it as it does every morning. */
export function useRetryToday() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => learnFetch<Edition>("/today/retry", { method: "POST" }),
    onSuccess: (edition) => {
      client.setQueryData<Edition>(learnKeys.today, edition);
      void client.invalidateQueries({ queryKey: learnKeys.news });
    },
    onError: (error) =>
      toast.error("Couldn't try again", { description: error.message }),
  });
}

/**
 * What earlier editions showed, for as long as posts are kept: a page of whole days at a
 * time, newest first, each next page asked for by the last one's `next`.
 */
export function useEarlierPosts(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: learnKeys.earlier,
    queryFn: ({ pageParam }) =>
      learnFetch<EarlierPosts>(
        pageParam
          ? `/earlier?before=${encodeURIComponent(pageParam)}`
          : "/earlier",
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next,
    enabled,
  });
}

export function useSavedPosts() {
  return useQuery({
    queryKey: learnKeys.saved,
    queryFn: () => learnFetch<SavedPosts>("/saved"),
  });
}

/** The fixed list of fields (about 40); fetched only when the settings are open. */
export function useProfessionGroups(enabled: boolean) {
  return useQuery({
    queryKey: learnKeys.groups,
    queryFn: () => learnFetch<ProfessionGroup[]>("/groups"),
    enabled,
    staleTime: Infinity,
  });
}

export function useUpdateLearnSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (update: LearnSettingsUpdate) =>
      learnFetch<LearnSettings>("/settings", { method: "PUT", body: update }),
    onSuccess: (settings) =>
      client.setQueryData<Edition>(learnKeys.today, (edition) =>
        edition ? { ...edition, settings } : edition,
      ),
  });
}

function snapshot(client: QueryClient) {
  return {
    today: client.getQueryData<Edition>(learnKeys.today),
    saved: client.getQueryData<SavedPosts>(learnKeys.saved),
    earlier: client.getQueryData<EarlierPages>(learnKeys.earlier),
  };
}

function restore(client: QueryClient, before?: ReturnType<typeof snapshot>) {
  if (!before) return;
  client.setQueryData(learnKeys.today, before.today);
  client.setQueryData(learnKeys.saved, before.saved);
  client.setQueryData(learnKeys.earlier, before.earlier);
}

/** Stop requests for the lists about to change, so a late answer can't undo the change. */
function holdLists(client: QueryClient) {
  return Promise.all(
    [learnKeys.today, learnKeys.saved, learnKeys.earlier].map((queryKey) =>
      client.cancelQueries({ queryKey }),
    ),
  );
}

/** Save or un-save a post. The mark changes at once and comes back if the server says no. */
export function useSetSaved() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ post, saved }: { post: Post; saved: boolean }) =>
      learnFetch<void>(`/posts/${post.id}/saved`, {
        method: saved ? "PUT" : "DELETE",
      }),
    onMutate: async ({ post, saved }) => {
      await holdLists(client);
      const before = snapshot(client);
      client.setQueryData<Edition>(learnKeys.today, (edition) =>
        edition
          ? { ...edition, posts: markSaved(edition.posts, post.id, saved) }
          : edition,
      );
      client.setQueryData<EarlierPages>(learnKeys.earlier, (earlier) =>
        earlierWith(earlier, (posts) => markSaved(posts, post.id, saved)),
      );
      client.setQueryData<SavedPosts>(learnKeys.saved, (list) =>
        list ? savedWith(list, post, saved) : list,
      );
      return before;
    },
    onError: (error, { saved }, before) => {
      restore(client, before);
      toast.error(saved ? "Couldn't save it" : "Couldn't remove it", {
        description: error.message,
      });
    },
    onSettled: () =>
      void client.invalidateQueries({ queryKey: learnKeys.saved }),
  });
}

/**
 * "Not for me": one press and the post is gone for good, from today and from Saved. It
 * comes back only if the server says no.
 */
export function useNotForMe() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ postId }: { postId: string }) =>
      learnFetch<void>(`/posts/${postId}/not-for-me`, {
        method: "POST",
        body: { reason: null },
      }),
    onMutate: async ({ postId }) => {
      await holdLists(client);
      const before = snapshot(client);
      client.setQueryData<Edition>(learnKeys.today, (edition) =>
        edition ? withoutPost(edition, postId) : edition,
      );
      client.setQueryData<EarlierPages>(learnKeys.earlier, (earlier) =>
        earlierWith(earlier, (posts) => posts.filter((p) => p.id !== postId)),
      );
      client.setQueryData<SavedPosts>(learnKeys.saved, (list) =>
        list ? { posts: list.posts.filter((p) => p.id !== postId) } : list,
      );
      return before;
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: learnKeys.news });
      toast("Removed for good", {
        description: "You won't see it again, and Tailr shows fewer like it.",
      });
    },
    onError: (error, _vars, before) => {
      restore(client, before);
      toast.error("Couldn't remove it", { description: error.message });
    },
  });
}

/**
 * A post is read once its explainer opens, its original opens, or it's heard. The mark
 * shows at once wherever the post is listed (today, Saved, Home) and comes back off if the
 * server says no. That undo is the only sign: the person didn't ask for the mark, so a
 * failure isn't worth an alert.
 */
export function useMarkRead() {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (postId: string) =>
      learnFetch<void>(`/posts/${postId}/read`, { method: "POST" }),
    onMutate: (postId) => {
      const todays = client
        .getQueryData<Edition>(learnKeys.today)
        ?.posts.find((p) => p.id === postId);
      client.setQueryData<Edition>(learnKeys.today, (edition) =>
        edition
          ? { ...edition, posts: markRead(edition.posts, postId) }
          : edition,
      );
      client.setQueryData<SavedPosts>(learnKeys.saved, (list) =>
        list ? { posts: markRead(list.posts, postId) } : list,
      );
      client.setQueryData<EarlierPages>(learnKeys.earlier, (earlier) =>
        earlierWith(earlier, (posts) => markRead(posts, postId)),
      );
      client.setQueryData<LearnNews>(learnKeys.news, (news) =>
        news ? newsAfterRead(news, postId, todays) : news,
      );
    },
    // Take back only the read mark: a save or a removal made meanwhile stays.
    onError: (_error, postId) => {
      client.setQueryData<Edition>(learnKeys.today, (edition) =>
        edition
          ? { ...edition, posts: markUnread(edition.posts, postId) }
          : edition,
      );
      client.setQueryData<SavedPosts>(learnKeys.saved, (list) =>
        list ? { posts: markUnread(list.posts, postId) } : list,
      );
      client.setQueryData<EarlierPages>(learnKeys.earlier, (earlier) =>
        earlierWith(earlier, (posts) => markUnread(posts, postId)),
      );
    },
    onSettled: () =>
      void client.invalidateQueries({ queryKey: learnKeys.news }),
  });
  const { mutate } = mutation;
  /** Mark it, unless this page already knows it's read. */
  const read = useCallback(
    (postId: string) => {
      if (!isRead(client, postId)) mutate(postId);
    },
    [client, mutate],
  );
  return { ...mutation, mutate: read };
}

function isRead(client: QueryClient, postId: string): boolean {
  const lists = [
    client.getQueryData<Edition>(learnKeys.today)?.posts,
    client.getQueryData<SavedPosts>(learnKeys.saved)?.posts,
    ...(client
      .getQueryData<EarlierPages>(learnKeys.earlier)
      ?.pages.map((page) => page.posts) ?? []),
  ];
  return lists.some((posts) => posts?.some((p) => p.id === postId && p.read));
}

/** Opening a post's explainer reads it: marked once per post this page shows. */
export function useMarkReadOnOpen(postId: string) {
  const { mutate } = useMarkRead();
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (done.current === postId) return;
    done.current = postId;
    mutate(postId);
  }, [postId, mutate]);
}

/** Ask for an explainer: ready at once if someone already has it, else written now. */
export function useStartPiece() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ postId }: { postId: string }) =>
      learnFetch<Piece>(`/posts/${postId}/pieces`, {
        method: "POST",
        body: { kind: "explainer" },
      }),
    onSuccess: (piece) => client.setQueryData(learnKeys.piece(piece.id), piece),
  });
}

/** One explainer, followed every 1.5 s while it's being written. */
export function usePiece(id: string | undefined) {
  return useQuery({
    queryKey: learnKeys.piece(id ?? ""),
    queryFn: () => learnFetch<Piece>(`/pieces/${id}`),
    enabled: Boolean(id),
    refetchInterval: (query) => piecePollMs(query.state.data),
  });
}

export function useReportPiece() {
  return useMutation({
    mutationFn: ({ pieceId, note }: { pieceId: string; note: string | null }) =>
      learnFetch<void>(`/pieces/${pieceId}/report`, {
        method: "POST",
        body: { note },
      }),
  });
}

/** Today's edition in brief, for Home and the menu's Learn badge. Never builds one. */
export function useLearnNews() {
  const client = useQueryClient();
  useLiveEvent<{ kind?: string }>("notification", (event) => {
    if (event.data.kind?.startsWith("learn."))
      void client.invalidateQueries({ queryKey: learnKeys.news });
  });
  return useQuery({
    queryKey: learnKeys.news,
    queryFn: () => learnFetch<LearnNews>("/news"),
    staleTime: 60_000,
  });
}

/**
 * Opening Learn marks today's posts as seen: Home and the menu stop calling them new. The
 * page keeps its own "New" marks until you leave.
 */
export function useMarkSeen(ready: boolean, shown: string) {
  const client = useQueryClient();
  const done = useRef<string | null>(null);
  const seen = useMutation({
    mutationFn: () => learnFetch<void>("/seen", { method: "POST" }),
    onSuccess: () =>
      client.setQueryData<LearnNews>(learnKeys.news, (news) =>
        news ? { ...news, unseen: 0 } : news,
      ),
  });
  const { mutate } = seen;
  // Again whenever the list changes while you're here (a check added posts).
  useEffect(() => {
    if (!ready || done.current === shown) return;
    done.current = shown;
    mutate();
  }, [ready, shown, mutate]);
}

/**
 * "Check for new posts": Tailr checks every source now (in the background, so the page
 * stays usable) and adds anything new to today's edition. Coming back to the page while it
 * runs picks it up again.
 */
export function useCheckForPosts() {
  const client = useQueryClient();
  const check = useResumableTask<void, RefreshResult>(
    "learn.refresh",
    () => learnFetch<Task>("/refresh", { method: "POST" }),
    {
      freshFor: 5 * 60_000,
      onFailed: (message) =>
        toast.error("Couldn't check for new posts", { description: message }),
    },
  );
  const { result, dismiss, task } = check;
  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (!result || !task || reported.current === task.id) return;
    reported.current = task.id;
    toast(refreshLine(result.added));
    void client.invalidateQueries({ queryKey: learnKeys.today });
    void client.invalidateQueries({ queryKey: learnKeys.news });
    dismiss();
  }, [result, task, dismiss, client]);
  return check;
}

/**
 * The explainer for one post, on its own page: asked for once when the page opens (ready
 * at once if someone already has it, else written now), then followed.
 */
export function usePieceFor(postId: string) {
  const start = useStartPiece();
  const asked = useRef<string | null>(null);
  const { mutate } = start;
  useEffect(() => {
    if (asked.current === postId) return;
    asked.current = postId;
    mutate({ postId });
  }, [postId, mutate]);
  const started = start.data?.post_id === postId ? start.data : undefined;
  const query = usePiece(started?.id);
  return {
    piece: query.data ?? started,
    start,
    query,
    retry: () => mutate({ postId }),
  };
}
