import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";
import {
  useCheckForPosts,
  useEarlierPosts,
  useLearnToday,
  useMarkSeen,
  useRetryToday,
  useSavedPosts,
} from "./api";
import { EditionAside } from "./components/EditionAside";
import { EditionHero } from "./components/EditionHero";
import { EditionList } from "./components/EditionList";
import { LabelFilter } from "./components/LabelFilter";
import { LearnSettingsPanel } from "./components/LearnSettings";
import { ChatsList } from "./components/ChatsList";
import { LearnTabs } from "./components/LearnTabs";
import { PostRow } from "./components/PostRow";
import { editionSections, sourcesToday } from "./sections";
import type { Label, Post } from "./types";
import { useChats } from "./chat/api";
import { panelId, tabId, type LearnTab } from "./tabs";

function Loading() {
  return (
    <div className="grid min-h-[30vh] place-items-center">
      <Spinner className="size-7 text-ink-3" />
    </div>
  );
}

function Note({
  title,
  children,
  action,
}: {
  title?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="max-w-[40rem] py-10">
      {title && <h2 className="type-heading">{title}</h2>}
      <p className={cn("text-ink-2", title && "mt-2")}>{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

function Panel({ tab, children }: { tab: LearnTab; children: ReactNode }) {
  return (
    <div role="tabpanel" id={panelId(tab)} aria-labelledby={tabId(tab)}>
      {children}
    </div>
  );
}

/**
 * Posts that were new when they first showed on this visit. Opening Learn marks them seen
 * on the server, so the page remembers them itself until you leave.
 */
function useNewIds(posts: Post[]): ReadonlySet<string> {
  const [ids, setIds] = useState<ReadonlySet<string>>(() => new Set());
  const incoming = posts.filter((post) => post.new && !ids.has(post.id));
  if (incoming.length > 0)
    setIds(new Set([...ids, ...incoming.map((post) => post.id)]));
  return ids;
}

/** The bar under the head: Today or Saved, then today's label filters between two rules. */
const ruled =
  "relative before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-teal before:[filter:url(#speckle)] after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-teal";

const NONE: ReadonlySet<string> = new Set();

const FOOTNOTE =
  "Tailr writes every summary and explainer from the original sources; each title links to its source. Posts you don't save are gone after 7 days.";

/**
 * Learn: a personal daily edition of AI news worth your time, printed like a zine. Each
 * post says where it's from, has a summary to read or hear, why it's here for you, a
 * 5-minute explainer, and a stamp once it's read.
 */
export function LearnPage() {
  const today = useLearnToday();
  const saved = useSavedPosts();
  const chats = useChats();
  const check = useCheckForPosts();
  const retry = useRetryToday();
  const [tab, setTab] = useState<LearnTab>("today");
  const [filter, setFilter] = useState<Label | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsFocus, setSettingsFocus] = useState(false);
  const settingsId = useId();

  const edition = today.data;
  const setup = edition?.state === "needs_setup";
  const earlier = useEarlierPosts(edition !== undefined && !setup);
  const posts = edition?.state === "ready" ? edition.posts : [];
  const earlierPosts = earlier.data?.pages.flatMap((page) => page.posts) ?? [];
  const listed = [...posts, ...earlierPosts];
  const seenNew = useNewIds(posts);
  // On the first visit of the day every post is new; marking them all says nothing.
  const newIds = seenNew.size < posts.length ? seenNew : NONE;
  useMarkSeen(
    edition?.state === "ready",
    posts.map((post) => post.id).join(","),
  );
  const savedPosts = (saved.data?.posts ?? []).filter((post) => post.saved);
  // A filter whose posts have all gone shows everything again.
  const label =
    filter && listed.some((p) => p.label === filter) ? filter : null;
  const withLabel = (list: Post[]) =>
    label ? list.filter((post) => post.label === label) : list;
  const shown = withLabel(posts);
  const shownEarlier = withLabel(earlierPosts);

  const openSettings = () => {
    setSettingsFocus(true);
    setSettingsOpen(true);
  };
  const toggleSettings = () => {
    setSettingsFocus(false);
    setSettingsOpen((open) => !open);
  };
  const switchTab = (next: LearnTab) => {
    setTab(next);
    const button = document.getElementById(tabId(next));
    button?.scrollIntoView?.({ block: "nearest" });
    button?.focus();
  };

  /** Where today's edition stands, when it has no posts to show yet (or any more). */
  const todayNote = () => {
    if (edition?.state === "building")
      return (
        <p role="status" className="flex items-center gap-3 py-8 text-ink-2">
          <span aria-hidden>
            <Spinner className="size-5" />
          </span>
          Reading today's AI news for you. Saved posts are under Saved
          meanwhile.
        </p>
      );
    if (edition?.state === "failed")
      return (
        <Note
          action={
            <Button loading={retry.isPending} onClick={() => retry.mutate()}>
              Try again
            </Button>
          }
        >
          It takes a minute or two. Saved posts are under Saved meanwhile.
        </Note>
      );
    if (edition?.state === "empty")
      return (
        <Note
          title="Want more on your page?"
          action={
            <Button variant="secondary" onClick={openSettings}>
              Learn settings
            </Button>
          }
        >
          Add topics you care about, or change how deep it goes. Tailr uses them
          from the next edition.
        </Note>
      );
    if (posts.length === 0)
      return (
        <Note>
          Nothing left in today's edition. Check for new posts, or come back for
          the next edition.
        </Note>
      );
    return null;
  };

  /** Posts from earlier editions stay listed until they're deleted, a page of days at a time. */
  const earlierFoot = () => {
    if (earlier.isError)
      return (
        <p role="alert" className="mt-8 text-[0.9375rem] text-pin">
          Earlier posts didn't load.{" "}
          <button
            type="button"
            className="underline underline-offset-4"
            onClick={() => void earlier.refetch()}
          >
            Try again
          </button>
        </p>
      );
    if (!earlier.hasNextPage) return null;
    return (
      <Button
        variant="secondary"
        className="mt-8"
        loading={earlier.isFetchingNextPage}
        onClick={() => void earlier.fetchNextPage()}
      >
        Show earlier posts
      </Button>
    );
  };

  const todayList = () => {
    if (today.isPending) return <Loading />;
    if (!edition)
      return (
        <div role="alert" className="py-8">
          <p className="text-pin">
            {today.error?.message ?? "Something went wrong. Try again."}
          </p>
          <Button
            className="mt-4"
            loading={today.isFetching}
            onClick={() => void today.refetch()}
          >
            Try again
          </Button>
        </div>
      );
    return (
      <>
        {todayNote()}
        {shown.length + shownEarlier.length > 0 && (
          <EditionList
            sections={editionSections(shown, {
              filtered: label !== null,
              earlier: shownEarlier,
            })}
            newIds={newIds}
          />
        )}
        {earlierFoot()}
      </>
    );
  };

  const savedList = () => {
    if (saved.isPending) return <Loading />;
    if (saved.isError)
      return (
        <p role="alert" className="py-8 text-pin">
          {saved.error.message}
        </p>
      );
    if (savedPosts.length === 0)
      return (
        <Note>
          Save posts you want to come back to. They stay here until you remove
          them.
        </Note>
      );
    return (
      <div className="pt-4">
        <h2 className="sr-only">Saved posts</h2>
        <ol>
          {savedPosts.map((post) => (
            <PostRow key={post.id} post={post} inSaved />
          ))}
        </ol>
      </div>
    );
  };

  const chatsList = () => {
    if (chats.isPending) return <Loading />;
    if (chats.isError)
      return (
        <p role="alert" className="py-8 text-pin">
          {chats.error.message}
        </p>
      );
    if (chats.data.chats.length === 0)
      return (
        <Note>Your chats show here. Tap Ask on any post to start one.</Note>
      );
    return <ChatsList chats={chats.data.chats} />;
  };
  const lists: Record<LearnTab, () => ReactNode> = {
    today: todayList,
    saved: savedList,
    chats: chatsList,
  };
  const tabNotes: Record<LearnTab, string> = {
    today: "Today's edition, picked for your work.",
    saved: "Saved posts stay until you remove them.",
    chats: "Ask about any post. Your chats are kept here.",
  };

  return (
    <div className="page-wrap pb-20">
      <EditionHero
        edition={edition}
        failed={today.isError}
        sources={sourcesToday(posts).length}
        settingsOpen={settingsOpen}
        onToggleSettings={toggleSettings}
        settingsId={settingsId}
        checking={check.running}
        onCheck={() => check.run()}
      />

      {settingsOpen && edition && !setup && (
        <LearnSettingsPanel
          id={settingsId}
          settings={edition.settings}
          focusOnOpen={settingsFocus}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {!setup && (
        <>
          <div className="mt-2">
            <LearnTabs
              tab={tab}
              onChange={setTab}
              counts={{
                today: edition?.state === "ready" ? posts.length : undefined,
                saved: saved.data ? savedPosts.length : undefined,
                chats: chats.data?.chats.length,
              }}
            />
            <div className={cn(ruled, "min-h-4")}>
              {tab === "today" && listed.length > 0 ? (
                <LabelFilter
                  posts={listed}
                  shown={[...shown, ...shownEarlier]}
                  active={label}
                  onChange={setFilter}
                />
              ) : (
                <p className="py-4 text-[0.9375rem] text-ink-2">
                  {tabNotes[tab]}
                </p>
              )}
            </div>
          </div>
          <div className="grid gap-x-14 gap-y-12 pb-4 xl:grid-cols-[minmax(0,8fr)_minmax(0,3.4fr)]">
            <div className="min-w-0">
              <Panel tab={tab}>{lists[tab]()}</Panel>
              <p className="mt-8 max-w-[65ch] text-[0.875rem] text-ink-3">
                {FOOTNOTE}
              </p>
            </div>
            <div className="xl:pt-[2.125rem]">
              <EditionAside
                posts={edition?.state === "ready" ? posts : []}
                settings={edition?.settings}
                savedCount={saved.data ? savedPosts.length : undefined}
                inSaved={tab === "saved"}
                onSaved={() => switchTab(tab === "saved" ? "today" : "saved")}
                settingsOpen={settingsOpen}
                settingsId={settingsId}
                onChangeSettings={openSettings}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
