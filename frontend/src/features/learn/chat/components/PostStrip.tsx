import { ExternalLink, Timer } from "lucide-react";
import { Link } from "react-router";
import { piecePath } from "../../api";
import { postDay } from "../../words";
import type { ChatPost } from "../types";

const linkClass =
  "inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal";

/** The post this chat is about, on the pink panel: where it's from, its title, two ways in. */
export function PostStrip({ post }: { post: ChatPost }) {
  return (
    <section
      aria-label="The post"
      className="panel-pink mt-3 flex flex-wrap items-start justify-between gap-x-6 gap-y-1 px-[1.125rem] pb-2 pt-4"
    >
      <div className="min-w-0 max-w-[30rem]">
        <p className="text-[0.8125rem] text-ink-2">
          <span className="font-semibold text-ink">{post.source_name}</span> ·{" "}
          {postDay(post)}
        </p>
        <p className="mt-1 break-words font-display text-[1.25rem] font-[750] leading-[1.08] [font-stretch:75%]">
          {post.title}
        </p>
      </div>
      <div className="flex gap-4">
        <a
          href={post.url}
          target="_blank"
          rel="noreferrer"
          className={linkClass}
        >
          <ExternalLink
            className="size-[1.0625rem] text-teal-deep"
            aria-hidden
          />
          Post
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <Link to={piecePath(post.id)} className={linkClass}>
          <Timer className="size-[1.0625rem] text-teal-deep" aria-hidden />
          Explainer
        </Link>
      </div>
    </section>
  );
}
