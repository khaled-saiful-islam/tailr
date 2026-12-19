import { useId } from "react";
import { cn } from "@/lib/cn";
import type { EditionSection } from "../sections";
import { PostRow } from "./PostRow";

function Section({
  section,
  newIds,
}: {
  section: EditionSection;
  newIds: ReadonlySet<string>;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <div className="rule-top mb-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={headingId} className="type-heading">
          {section.title}
        </h2>
        {section.note && (
          <p className="w-full pb-1 text-[0.875rem] text-ink-3 sm:w-auto sm:pb-0">
            {section.note}
          </p>
        )}
      </div>
      <ol
        className={cn(
          section.lead &&
            "panel-pink mt-3 px-4 sm:px-[1.625rem] [&>li:last-child]:[background:none]",
        )}
      >
        {section.posts.map((post) => (
          <PostRow
            key={post.id}
            post={post}
            big={section.lead}
            isNew={newIds.has(post.id)}
          />
        ))}
      </ol>
    </section>
  );
}

/**
 * Today's edition in sections: the lead on a pink panel, then new releases, company and
 * lab blogs, the news, the community and research, each under a teal rule.
 */
export function EditionList({
  sections,
  newIds,
}: {
  sections: EditionSection[];
  newIds: ReadonlySet<string>;
}) {
  return (
    <div className="flex flex-col gap-11 pt-8 md:pt-[2.125rem]">
      {sections.map((section) => (
        <Section key={section.key} section={section} newIds={newIds} />
      ))}
    </div>
  );
}
