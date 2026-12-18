import { ArrowRight } from "lucide-react";
import { useId } from "react";
import { Link } from "react-router";
import { useLearnNews } from "@/features/learn/api";
import { LABEL_ICONS } from "@/features/learn/labels";
import { LABEL_WORDS, postWhen } from "@/features/learn/words";
import { cn } from "@/lib/cn";

/**
 * Home's sign of Learn: what came in since you last opened it (or, when you've seen it
 * all, today's top posts), each with its label's colour and sign. Hidden until Learn has
 * an edition for you.
 */
export function NewInLearn({ className }: { className?: string }) {
  const headingId = useId();
  const news = useLearnNews();
  const data = news.data;
  if (!data || data.state !== "ready" || data.total === 0) return null;
  const fresh = data.unseen > 0;

  return (
    <section aria-labelledby={headingId} className={className}>
      <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
        <h2 id={headingId} className="type-heading">
          {fresh ? "New in Learn" : "Today in Learn"}
          <span className="type-figure ml-2.5 text-[1.0625rem] text-hue-learn-text">
            {fresh ? data.unseen : data.total}
          </span>
        </h2>
        <Link
          to="/learn"
          className="inline-flex shrink-0 items-center gap-1.5 text-[0.9375rem] font-semibold text-chalk underline-offset-4 hover:underline"
        >
          Open Learn
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul>
        {data.posts.map((post) => {
          const Icon = LABEL_ICONS[post.label];
          return (
            <li
              key={post.id}
              data-mark={post.label}
              className="border-b border-line"
            >
              <Link
                to="/learn"
                className="group grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 py-3.5"
              >
                <Icon
                  className="mt-0.5 size-5 text-[var(--mark)]"
                  strokeWidth={2.25}
                  aria-hidden
                />
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug group-hover:underline">
                    {post.title}
                  </span>
                  <span className="mt-1 block text-[0.875rem] text-ink-3">
                    <span className="font-semibold text-[var(--mark)]">
                      {LABEL_WORDS[post.label]}
                    </span>
                    <span aria-hidden> · </span>
                    {post.source_name}
                    <span aria-hidden> · </span>
                    {postWhen(post)}
                    {post.new && (
                      <span
                        className={cn(
                          "type-tab ml-2 align-[0.05em] text-hue-learn-text",
                        )}
                      >
                        New
                      </span>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {data.total > data.posts.length && (
        <p className="mt-3 text-[0.875rem] text-ink-3">
          {data.total} things for you in today's edition.
        </p>
      )}
    </section>
  );
}
