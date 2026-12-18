import {
  Bookmark,
  BookmarkCheck,
  BookOpenText,
  ExternalLink,
  FlaskConical,
  X,
} from "lucide-react";
import { useId } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { piecePath, postAudioUrl, useNotForMe, useSetSaved } from "../api";
import type { Post } from "../types";
import { KIND_WORDS, listenTime, postWhen } from "../words";
import { LabelMark } from "./LabelMark";
import { PlayButton } from "./PlayButton";

/** Link out to the original, in a new tab. */
function OutLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="underline decoration-line-strong underline-offset-4 hover:text-ink hover:decoration-current"
    >
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function SaveButton({ post, inSaved }: { post: Post; inSaved: boolean }) {
  const setSaved = useSetSaved();
  const toggle = () => {
    const saved = !post.saved;
    setSaved.mutate({ post, saved });
    if (!saved && inSaved)
      toast("Removed from Saved", {
        description: post.title,
        action: {
          label: "Undo",
          onClick: () => setSaved.mutate({ post, saved: true }),
        },
      });
  };
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-pressed={post.saved}
      onClick={toggle}
      icon={
        post.saved ? (
          <BookmarkCheck className="size-4" aria-hidden />
        ) : (
          <Bookmark className="size-4" aria-hidden />
        )
      }
      className={cn(post.saved && "text-hue-learn-text")}
    >
      {post.saved ? "Saved" : "Save"}
    </Button>
  );
}

const KIND_ICON = { explainer: BookOpenText, lab: FlaskConical } as const;

/** The two ways into a post: a 5-minute explainer or a 30-minute lab, each on its own page. */
function Pieces({ post }: { post: Post }) {
  return (
    <>
      {(["explainer", "lab"] as const).map((kind) => {
        const Icon = KIND_ICON[kind];
        return (
          <Button key={kind} asChild variant="secondary" size="sm">
            <Link to={piecePath(post.id, kind)}>
              <Icon className="size-4" aria-hidden />
              {KIND_WORDS[kind]}
              <span className="sr-only">: {post.title}</span>
            </Link>
          </Button>
        );
      })}
    </>
  );
}

/**
 * One post under a rule in its label's colour, the label hanging from it: then the title
 * linking out, the summary to read or hear, why it's here for you, and what to do with it.
 * The first post of the day is the lead and reads larger.
 */
export function PostRow({
  post,
  inSaved = false,
  lead = false,
  isNew = false,
}: {
  post: Post;
  /** On the Saved tab: no "Not for me", and un-saving offers an undo. */
  inSaved?: boolean;
  lead?: boolean;
  /** Added since the person last opened Learn. */
  isNew?: boolean;
}) {
  const titleId = useId();
  const notForMe = useNotForMe();
  const published = post.published_at ?? post.found_at;

  return (
    <li
      data-mark={post.label}
      className={cn("border-t-2 border-[var(--mark)]", lead ? "pb-10" : "pb-8")}
    >
      <article aria-labelledby={titleId}>
        <div className="flex flex-wrap items-start gap-x-2 gap-y-2">
          <LabelMark label={post.label} />
          {post.big && (
            <span className="hang-tab type-tab [--mark-soft:var(--ink)] [--mark:var(--canvas)]">
              Big update
            </span>
          )}
          {isNew && (
            <span className="type-tab pt-[0.3125rem] text-hue-learn-text">
              New
            </span>
          )}
          <p className="pt-1 text-[0.875rem] text-ink-3 sm:ml-auto">
            <span className="inline-block font-semibold text-ink-2">
              {post.source_name}
            </span>{" "}
            <span aria-hidden>·</span>{" "}
            <time dateTime={published} className="inline-block">
              {postWhen(post)}
            </time>
          </p>
        </div>

        <h2
          id={titleId}
          className={cn(
            "mt-4 max-w-[48rem] text-balance",
            lead
              ? "text-[clamp(1.5rem,1.15rem+1.1vw,2rem)] font-bold leading-[1.15] tracking-[-0.01em]"
              : "text-[1.25rem] font-semibold leading-snug",
          )}
        >
          <a
            href={post.url}
            target="_blank"
            rel="noreferrer noopener"
            className="decoration-[var(--mark)] decoration-2 underline-offset-[0.18em] hover:underline"
          >
            {post.title}
            <ExternalLink
              className="ml-1.5 inline size-[0.8em] align-[-0.05em] text-ink-3"
              aria-hidden
            />
            <span className="sr-only">
              {" "}
              (opens {post.source_name} in a new tab)
            </span>
          </a>
        </h2>

        {post.summary ? (
          <p
            className={cn(
              "mt-3 max-w-[65ch] text-pretty text-ink-2",
              lead && "text-[1.0625rem] leading-relaxed",
            )}
          >
            {post.summary}
          </p>
        ) : (
          <p className="mt-3 text-ink-3">
            Tailr is still writing the summary. The explainer has the whole
            story.
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          {post.summary && (
            <PlayButton
              id={`summary-${post.id}`}
              src={postAudioUrl(post.id)}
              title={post.title}
              what="the summary"
              duration={listenTime(`${post.title} ${post.summary}`)}
              size={lead ? "lg" : "md"}
              className="-ml-0.5"
            />
          )}
          {post.why && (
            <p className="max-w-[65ch] text-[0.9375rem]">
              <span className="font-semibold">Why you:</span>{" "}
              <span className="text-ink-2">{post.why}</span>
            </p>
          )}
        </div>

        {post.other_sources.length > 0 && (
          <p className="mt-2 text-[0.875rem] text-ink-3">
            Also on{" "}
            {post.other_sources.map((source, index) => (
              <span key={source.url}>
                <OutLink href={source.url}>{source.name}</OutLink>
                {index < post.other_sources.length - 1 ? ", " : ""}
              </span>
            ))}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-3">
          <Pieces post={post} />
          <div className="-ml-3 flex items-center sm:-mr-3 sm:ml-auto">
            <SaveButton post={post} inSaved={inSaved} />
            {!inSaved && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => notForMe.mutate({ postId: post.id })}
                icon={<X className="size-4" aria-hidden />}
              >
                Not for me
                <span className="sr-only">: {post.title}</span>
              </Button>
            )}
          </div>
        </div>
      </article>
    </li>
  );
}
