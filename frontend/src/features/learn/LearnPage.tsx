import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";
import {
  useCheckForPosts,
  useLearnToday,
  useMarkSeen,
  useSavedPosts,
} from "./api";
import { LabelKey } from "./components/LabelKey";
import { LearnHeader } from "./components/LearnHeader";
import { LearnSettingsPanel } from "./components/LearnSettings";
import { LearnTabs } from "./components/LearnTabs";
import { PostRow } from "./components/PostRow";
import type { Label, Post } from "./types";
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

function Posts({
  posts,
  inSaved,
  lead,
  newIds,
}: {
  posts: Post[];
  inSaved?: boolean;
  /** The first post reads larger. */
  lead?: boolean;
  newIds?: ReadonlySet<string>;
}) {
  return (
    <ul className="mt-8 flex flex-col gap-2">
      {posts.map((post, index) => (
        <PostRow
          key={post.id}
          post={post}
          inSaved={inSaved}
          lead={lead && index === 0}
          isNew={newIds?.has(post.id)}
        />
      ))}
    </ul>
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

const FOOTNOTE =
  "Tailr writes every summary, explainer and lab from the original sources; each title links to its source. Posts you don't save are gone after 14 days.";

/**
 * Learn: a personal daily edition of AI news worth your time. Each post has a summary to
 * read or hear, why it's here for you, and a 5-minute explainer or a 30-minute lab.
 */
export function LearnPage() {
  const today = useLearnToday();
  const saved = useSavedPosts();
  const check = useCheckForPosts();
  const [tab, setTab] = useState<LearnTab>("today");
  const [filter, setFilter] = useState<Label | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsFocus, setSettingsFocus] = useState(false);
  const settingsId = useId();

  const edition = today.data;
  const posts = edition?.state === "ready" ? edition.posts : [];
  const newIds = useNewIds(posts);
  useMarkSeen(
    edition?.state === "ready",
    posts.map((post) => post.id).join(","),
  );
  const savedPosts = (saved.data?.posts ?? []).filter((post) => post.saved);
  const setup = edition?.state === "needs_setup";
  // A filter whose posts have all gone shows everything again.
  const label = filter && posts.some((p) => p.label === filter) ? filter : null;
  const shown = label ? posts.filter((post) => post.label === label) : posts;

  const openSettings = () => {
    setSettingsFocus(true);
    setSettingsOpen(true);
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
    if (edition.state === "building")
      return (
        <p role="status" className="flex items-center gap-3 py-8 text-ink-2">
          <span aria-hidden>
            <Spinner className="size-5" />
          </span>
          Reading today's AI news for you. Saved posts are under Saved
          meanwhile.
        </p>
      );
    if (edition.state === "empty")
      return (
        <Note
          title="Want more on your page?"
          action={
            <Button variant="secondary" onClick={openSettings}>
              Change what you see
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
    return <Posts posts={shown} lead={!label} newIds={newIds} />;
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
    return <Posts posts={savedPosts} inSaved />;
  };

  const keyProps = { posts, active: label, onChange: setFilter };

  return (
    <div className="mx-auto w-full max-w-[80rem] px-5 pb-16 pt-8 sm:px-8 lg:px-10 xl:px-16 lg:pt-12">
      <LearnHeader
        edition={edition}
        failed={today.isError}
        settingsOpen={settingsOpen}
        onToggleSettings={() => {
          setSettingsFocus(false);
          setSettingsOpen((open) => !open);
        }}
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
        <div className="mt-12 grid gap-x-12 xl:grid-cols-12">
          <div className="min-w-0 xl:col-span-8">
            <LearnTabs
              tab={tab}
              onChange={setTab}
              counts={{
                today: edition?.state === "ready" ? posts.length : undefined,
                saved: saved.data ? savedPosts.length : undefined,
              }}
            />
            {tab === "today" && (
              <LabelKey {...keyProps} layout="row" className="mt-4 xl:hidden" />
            )}
            <Panel tab={tab}>
              {tab === "today" ? todayList() : savedList()}
            </Panel>
            <p className="mt-2 max-w-[65ch] text-[0.875rem] text-ink-3 xl:hidden">
              {FOOTNOTE}
            </p>
          </div>
          <aside className="hidden xl:col-span-4 xl:block">
            <div className="sticky top-10 flex flex-col gap-8">
              {tab === "today" && <LabelKey {...keyProps} layout="column" />}
              <p className="text-[0.875rem] leading-relaxed text-ink-3">
                {FOOTNOTE}
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
