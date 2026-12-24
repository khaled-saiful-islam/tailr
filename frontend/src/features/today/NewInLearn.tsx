import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { learnKeys, useLearnNews, useMarkRead } from "@/features/learn/api";
import { LABEL_ICONS } from "@/features/learn/labels";
import type { Edition, LearnNews, Post } from "@/features/learn/types";
import {
  LABEL_WORDS,
  nextEditionLabel,
  sourceKindWord,
} from "@/features/learn/words";
import { HomeSection, RowsLoading, SectionError } from "./HomeSection";

/** "12 posts today, 9 unread." */
function countLine(news: LearnNews, firstDay: boolean): string {
  const posts = news.total === 1 ? "1 post" : `${news.total} posts`;
  if (firstDay)
    return `Ready from day one: ${posts} picked from the skills on your CV.`;
  const unread = news.unread === 0 ? "all read" : `${news.unread} unread`;
  return `${posts} today, ${unread}.`;
}

/** Marks a post read once its original opens (it may already be). */
function useReadIt(post: Post): () => void {
  const { mutate } = useMarkRead();
  return () => {
    if (!post.read) mutate(post.id);
  };
}

/** Where a post comes from, what kind of source it is, and its label with its sign. */
function SourceLine({ post }: { post: Post }) {
  const Icon = LABEL_ICONS[post.label];
  const kind = sourceKindWord(post.source_kind);
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-[5px] text-[0.875rem] leading-[1.3]">
      <b className="font-semibold text-ink">{post.source_name}</b>
      {kind && <span className="tag-outline">{kind}</span>}
      <span data-mark={post.label} className="label-chip">
        <Icon className="size-3.5" strokeWidth={2.25} aria-hidden />
        {LABEL_WORDS[post.label]}
      </span>
      {post.read && <span className="tag-outline">Read</span>}
    </p>
  );
}

function PostLink({ post, className }: { post: Post; className: string }) {
  const readIt = useReadIt(post);
  return (
    <a
      href={post.url}
      target="_blank"
      rel="noreferrer noopener"
      onClick={readIt}
      className={className}
    >
      {post.title}
      <span className="sr-only"> (opens {post.source_name} in a new tab)</span>
    </a>
  );
}

/** Today's top story, printed on a pink panel. */
function TopStory({ post }: { post: Post }) {
  const titleId = `top-story-${post.id}`;
  return (
    <article aria-labelledby={titleId} className="panel-pink mt-4 p-[18px]">
      <SourceLine post={post} />
      <h3
        id={titleId}
        className="my-3 font-display text-[1.6875rem] font-[750] leading-[1.02] [font-stretch:75%] [text-wrap:pretty]"
      >
        <PostLink
          post={post}
          className="no-underline hover:underline hover:decoration-teal hover:decoration-[3px]"
        />
      </h3>
      <p className="text-[0.90625rem] leading-[1.45] text-ink-2">
        <span className="why-tag">Why you</span>
        {post.why}
      </p>
    </article>
  );
}

function MorePost({ post }: { post: Post }) {
  return (
    <li className="rule-dots pb-3.5 pt-[13px]">
      <PostLink
        post={post}
        className="mb-1.5 block text-[0.96875rem] font-semibold leading-[1.35] no-underline hover:underline"
      />
      <SourceLine post={post} />
    </li>
  );
}

const WAITING: Record<LearnNews["state"], { line: string; action: string }> = {
  building: {
    line: "Putting today's edition together. It's ready in a minute or two.",
    action: "Open Daily Read",
  },
  failed: {
    line: "Tailr couldn't put today's edition together. Open Daily Read to try again.",
    action: "Open Daily Read",
  },
  needs_setup: {
    line: "Tell Tailr what you do, and Daily Read picks the AI news worth your time for your work.",
    action: "Set up Daily Read",
  },
  empty: {
    line: "Nothing worth your time today. Tailr looks again for the next edition.",
    action: "Open Daily Read",
  },
  ready: {
    line: "You've been through today's edition.",
    action: "Open Daily Read",
  },
};

function Waiting({ state }: { state: LearnNews["state"] }) {
  const { line, action } = WAITING[state];
  return (
    <div className="mt-3 grid justify-items-start gap-3">
      <p className="text-[0.9375rem] text-ink-2">{line}</p>
      <Button asChild variant="secondary">
        <Link to="/daily-read">{action}</Link>
      </Button>
    </div>
  );
}

function TodayEdition({
  news,
  firstDay,
}: {
  news: LearnNews;
  firstDay: boolean;
}) {
  // Learn's own page may already know who the edition is for and when the next one comes;
  // Home never asks for it, so opening Home never starts an edition.
  const edition = useQueryClient().getQueryData<Edition>(learnKeys.today);
  const next = nextEditionLabel(edition?.next_edition_at);
  const [top, ...rest] = news.posts;
  return (
    <>
      <p className="mt-1 text-[0.90625rem] text-ink-2">
        {countLine(news, firstDay)}
        {!firstDay && edition?.picked_for
          ? ` Picked for ${edition.picked_for}.`
          : ""}
      </p>
      <div className="md:max-xl:grid md:max-xl:grid-cols-2 md:max-xl:items-start md:max-xl:gap-x-11">
        {top && <TopStory post={top} />}
        {rest.length > 0 && (
          <ul className="md:max-xl:mt-2">
            {rest.map((post) => (
              <MorePost key={post.id} post={post} />
            ))}
          </ul>
        )}
      </div>
      <div className="mt-4 grid justify-items-start gap-1.5">
        <Button asChild variant="secondary">
          <Link to="/daily-read">Read today's edition</Link>
        </Button>
        {next && (
          <p className="text-[0.875rem] text-ink-3">Next edition {next}</p>
        )}
      </div>
    </>
  );
}

/**
 * Home's sign of Learn: today's count and how much is unread, the top story on a pink
 * panel with its source, type and label, and the next two under it.
 */
export function NewInLearn({
  firstDay = false,
  className,
}: {
  firstDay?: boolean;
  className?: string;
}) {
  const news = useLearnNews();
  const data = news.data;
  const ready = data?.state === "ready" && data.total > 0;
  return (
    <HomeSection
      id="learn-heading"
      title="Daily Read"
      count={ready ? data.total : undefined}
      more={{ to: "/daily-read", label: "Today's edition" }}
      className={className}
    >
      {news.isPending ? (
        <RowsLoading />
      ) : news.isError || !data ? (
        <SectionError
          what="today's edition"
          onRetry={() => void news.refetch()}
        />
      ) : ready ? (
        <TodayEdition news={data} firstDay={firstDay} />
      ) : (
        <Waiting state={data.state} />
      )}
    </HomeSection>
  );
}
