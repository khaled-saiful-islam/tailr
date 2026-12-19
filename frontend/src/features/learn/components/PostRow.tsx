import { Check, ExternalLink } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/cn";
import { useMarkRead } from "../api";
import { otherSources, sourceType } from "../sections";
import type { Post } from "../types";
import { postDay } from "../words";
import { LabelChip } from "./LabelChip";
import { PostActions } from "./PostActions";

/** Link out to another report of the story, in a new tab. */
function OutLink({
  href,
  onOpen,
  children,
}: {
  href: string;
  onOpen: () => void;
  children: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      onClick={onOpen}
      className="font-semibold text-ink-2 underline hover:text-ink hover:decoration-teal"
    >
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** Marks the post read, once: when its original or another report opens, or it's heard. */
function useReadIt(post: Post): () => void {
  const { mutate } = useMarkRead();
  return () => {
    if (!post.read) mutate(post.id);
  };
}

/**
 * The margin beside a post: where it's from (name and kind), its day, its label, and a
 * "Read" stamp once it's read (or "New" if it arrived since the last visit). On phones it
 * runs as one wrapped line above the title, the stamp pressed in the corner.
 */
function Margin({ post, isNew }: { post: Post; isNew: boolean }) {
  const type = sourceType(post);
  const published = post.published_at ?? post.found_at;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-1.5 md:grid md:content-start md:justify-items-start md:gap-y-[0.4375rem] md:pt-[0.1875rem]",
        post.read && "pr-16 md:pr-0",
      )}
    >
      <p
        className={cn(
          "text-[0.9375rem] font-semibold leading-tight",
          post.read ? "text-ink-2" : "text-ink",
        )}
      >
        {post.source_name}
      </p>
      {type && <span className="tag-outline">{type}</span>}
      <p className="w-full text-[0.8125rem] text-ink-3 md:order-none md:w-auto">
        <time dateTime={published}>{postDay(post)}</time>
      </p>
      <LabelChip label={post.label} quiet={post.read} className="md:mt-1" />
      {post.read ? (
        <span className="date-stamp absolute right-0.5 top-4 text-[1rem] md:static md:mt-2 md:text-[1.1875rem]">
          Read
        </span>
      ) : (
        isNew && (
          <span className="count-dot px-2 text-[0.75rem] md:mt-1">New</span>
        )
      )}
    </div>
  );
}

/**
 * One post on a dotted rule: the margin says where it's from; then the title linking out,
 * the summary, why it's here for you, other reports of it, and what to do with it. A big
 * post reads larger. A read post prints lighter, its title checked and its margin stamped.
 */
export function PostRow({
  post,
  inSaved = false,
  big = false,
  isNew = false,
}: {
  post: Post;
  /** On the Saved tab: no "Not for me", and un-saving offers an undo. */
  inSaved?: boolean;
  /** On the lead panel: a larger title and summary. */
  big?: boolean;
  /** Added since the person last opened Learn. */
  isNew?: boolean;
}) {
  const titleId = useId();
  const readIt = useReadIt(post);
  const { read } = post;
  const others = otherSources(post);

  return (
    <li className="rule-dots">
      <article
        aria-labelledby={titleId}
        data-read={read || undefined}
        data-big={big || undefined}
        className={cn(
          "relative grid gap-x-7 gap-y-2.5 md:grid-cols-[11rem_minmax(0,1fr)]",
          big ? "pb-7 pt-6" : "pb-6 pt-5 md:pt-[1.375rem]",
        )}
      >
        <Margin post={post} isNew={isNew} />
        <div className="min-w-0">
          <h3
            id={titleId}
            className={cn(
              "font-display font-[750] [font-stretch:75%] [text-wrap:pretty]",
              big
                ? "max-w-[30ch] text-[clamp(1.875rem,1.5rem+0.9vw,2.25rem)]"
                : "max-w-[40ch] text-[clamp(1.5625rem,1.4rem+0.4vw,1.6875rem)]",
              "leading-[1.04]",
              read ? "text-ink-3" : "text-ink",
            )}
          >
            <a
              href={post.url}
              target="_blank"
              rel="noreferrer noopener"
              onClick={readIt}
              className="no-underline decoration-pink decoration-[3px] underline-offset-[0.12em] hover:underline"
            >
              {read && (
                <span
                  aria-hidden
                  className="mr-[0.22em] inline-grid size-[0.82em] place-items-center rounded-full bg-teal-deep align-[-0.06em] text-on-deep"
                >
                  <Check className="size-[0.62em]" strokeWidth={3.4} />
                </span>
              )}
              {post.title}
              <ExternalLink
                className="ml-[0.18em] inline size-[0.62em] align-[0.02em] text-ink-3"
                strokeWidth={2.2}
                aria-hidden
              />
              <span className="sr-only">
                {" "}
                ({read ? "read, " : ""}opens {post.source_name} in a new tab)
              </span>
            </a>
          </h3>

          {post.summary ? (
            <p
              className={cn(
                "mt-2.5 max-w-[66ch]",
                big ? "text-[1.0625rem]" : "text-base",
                "leading-[1.6]",
                read ? "text-ink-3" : "text-ink-2",
              )}
            >
              {post.summary}
            </p>
          ) : (
            <p className="mt-2.5 text-ink-3">
              Tailr is still writing the summary. The explainer has the whole
              story.
            </p>
          )}

          {post.why && (
            <p className="mt-2.5 max-w-[66ch] text-[0.9375rem] text-ink-2">
              <span
                className={cn(
                  "mr-1.5 inline-block rounded-[2px] px-1.5 pb-0.5 pt-px text-[0.8125rem] font-semibold leading-[1.35]",
                  read
                    ? "text-ink-3 shadow-[inset_0_0_0_1.25px_var(--ink-3)]"
                    : "bg-pink text-on-pink",
                )}
              >
                Why you
              </span>
              {post.why}
            </p>
          )}

          {others.length > 0 && (
            <p className="mt-1.5 text-[0.875rem] text-ink-3">
              Also covered by{" "}
              {others.map((source, index) => (
                <span key={source.url}>
                  <OutLink href={source.url} onOpen={readIt}>
                    {source.name}
                  </OutLink>
                  {index < others.length - 1 ? ", " : ""}
                </span>
              ))}
            </p>
          )}

          <PostActions post={post} inSaved={inSaved} onRead={readIt} />
        </div>
      </article>
    </li>
  );
}
