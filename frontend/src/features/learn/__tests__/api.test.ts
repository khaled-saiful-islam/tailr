import { ApiError } from "@/lib/api/client";
import {
  learnFetch,
  markRead,
  markSaved,
  newsAfterRead,
  PIECE_POLL_MS,
  piecePath,
  piecePollMs,
  savedWith,
  TODAY_POLL_MS,
  todayPollMs,
  withoutPost,
} from "../api";
import type { LearnNews } from "../types";
import { edition, explainer, post } from "./fixtures";
import { fakeServer } from "./helpers";

afterEach(() => vi.unstubAllGlobals());

describe("polling", () => {
  it("follows today's edition every 3 s only while it's being made", () => {
    expect(todayPollMs(edition({ state: "building" }))).toBe(TODAY_POLL_MS);
    expect(TODAY_POLL_MS).toBe(3000);
    for (const state of ["ready", "empty", "needs_setup"] as const)
      expect(todayPollMs(edition({ state }))).toBe(false);
    expect(todayPollMs(undefined)).toBe(false);
  });

  it("follows an explainer every 1.5 s only while it's being written", () => {
    expect(piecePollMs(explainer({ status: "writing" }))).toBe(PIECE_POLL_MS);
    expect(PIECE_POLL_MS).toBe(1500);
    expect(piecePollMs(explainer({ status: "ready" }))).toBe(false);
    expect(piecePollMs(explainer({ status: "failed" }))).toBe(false);
    expect(piecePollMs(undefined)).toBe(false);
  });

  it("opens a post's explainer at its own address", () => {
    expect(piecePath("a")).toBe("/daily-read/a/explainer");
  });
});

describe("changing the lists without touching the originals", () => {
  it("takes a post out of the edition", () => {
    const before = edition();
    const after = withoutPost(before, "a");
    expect(after.posts.map((p) => p.id)).toEqual(["b"]);
    expect(before.posts).toHaveLength(2);
  });

  it("marks a post saved in place", () => {
    const posts = [post("a"), post("b")];
    const marked = markSaved(posts, "b", true);
    expect(marked.map((p) => p.saved)).toEqual([false, true]);
    expect(posts[1]?.saved).toBe(false);
  });

  it("marks a post read in place", () => {
    const posts = [post("a"), post("b")];
    const marked = markRead(posts, "b");
    expect(marked.map((p) => p.read)).toEqual([false, true]);
    expect(posts[1]?.read).toBe(false);
  });

  it("counts one fewer unread today only for today's unread post", () => {
    const news: LearnNews = {
      state: "ready",
      total: 3,
      unseen: 0,
      unread: 2,
      posts: [post("a"), post("b", { read: true })],
    };
    const read = newsAfterRead(news, "a", undefined);
    expect([read.unread, read.posts[0]?.read]).toEqual([1, true]);
    expect(news.unread).toBe(2);
    // Already read, or not in today's edition at all: the count stays.
    expect(newsAfterRead(news, "b", undefined).unread).toBe(2);
    expect(newsAfterRead(news, "saved-last-week", undefined).unread).toBe(2);
    // Today's edition knows posts the three on Home don't show.
    expect(newsAfterRead(news, "c", post("c")).unread).toBe(1);
    expect(newsAfterRead({ ...news, unread: 0 }, "a", undefined).unread).toBe(
      0,
    );
  });

  it("puts a newly saved post first, and keeps an un-saved one for undo", () => {
    const list = { posts: [post("old", { saved: true })] };
    const added = savedWith(list, post("new"), true);
    expect(added.posts.map((p) => [p.id, p.saved])).toEqual([
      ["new", true],
      ["old", true],
    ]);
    const removed = savedWith(list, post("old"), false);
    expect(removed.posts.map((p) => [p.id, p.saved])).toEqual([["old", false]]);
    expect(savedWith(list, post("other"), false)).toEqual(list);
  });
});

describe("learnFetch", () => {
  it("sends JSON with the cookie and reads JSON back", async () => {
    const server = fakeServer({ "PUT /settings": { body: { depth: "new" } } });
    await expect(
      learnFetch("/settings", { method: "PUT", body: { depth: "new" } }),
    ).resolves.toEqual({ depth: "new" });
    const [url, init] = server.fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/v1/learn/settings");
    expect(init).toMatchObject({
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });
  });

  it("returns nothing for 204", async () => {
    fakeServer({ "PUT /posts/a/saved": { status: 204 } });
    await expect(
      learnFetch("/posts/a/saved", { method: "PUT" }),
    ).resolves.toBeUndefined();
  });

  it("turns the backend's error into an ApiError with its plain message", async () => {
    fakeServer({
      "PUT /settings": {
        status: 422,
        body: {
          error: { code: "invalid", message: "Pick one or two fields." },
        },
      },
    });
    const error = await learnFetch("/settings", {
      method: "PUT",
      body: {},
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 422,
      code: "invalid",
      message: "Pick one or two fields.",
    });
  });

  it("falls back to a plain message when the body isn't JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("oops", { status: 500 })),
    );
    await expect(learnFetch("/today")).rejects.toMatchObject({
      status: 500,
      message: "Something went wrong. Try again.",
    });
  });

  it("says when Tailr can't be reached", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(learnFetch("/today")).rejects.toMatchObject({
      status: 0,
      code: "network_error",
    });
  });
});
