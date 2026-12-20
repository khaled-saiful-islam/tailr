import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { sourcesToday } from "../sections";
import type { LearnSettings, Post } from "../types";
import { DEPTH_WORDS } from "../words";

const SOURCES_SHOWN = 8;
const MOST_SQUARES = 5;

/** A link-like button: black words on a pink underline that turns teal on hover. */
const textButton =
  "inline-flex min-h-11 items-center px-0.5 font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal";

function Block({
  title,
  extra,
  children,
}: {
  title: string;
  extra?: ReactNode;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <div className="rule-top flex items-center gap-3">
        <h2 id={headingId} className="type-heading">
          {title}
        </h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

/** Where today's posts came from, each with a halftone square per post. */
function SourcesToday({ posts }: { posts: Post[] }) {
  const [all, setAll] = useState(false);
  const tallies = sourcesToday(posts);
  const shown = all ? tallies : tallies.slice(0, SOURCES_SHOWN);
  const hidden = tallies.length - shown.length;
  return (
    <Block title="Sources today">
      <ul className="mt-1">
        {shown.map((source) => (
          <li
            key={source.name}
            className="rule-dots grid grid-cols-[minmax(0,1fr)_auto_1.375rem] items-center gap-3 pb-2.5 pt-2"
          >
            <span className="min-w-0">
              <span className="block text-[0.9375rem] font-semibold leading-tight">
                {source.name}
              </span>
              {source.detail && (
                <span className="block text-[0.8125rem] text-ink-3">
                  {source.detail}
                </span>
              )}
            </span>
            <span aria-hidden className="flex gap-[3px]">
              {Array.from(
                { length: Math.min(source.count, MOST_SQUARES) },
                (_, index) => (
                  <i
                    key={index}
                    className="halftone ink-speckle block size-4 [--ht-p:5px] [--ht-r:1.5px]"
                  />
                ),
              )}
            </span>
            <span className="type-figure text-right text-[1.5rem] leading-[0.8]">
              {source.count}
              <span className="sr-only">
                {source.count === 1 ? " post" : " posts"}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className={cn(textButton, "mt-1 text-[0.9375rem]")}
        >
          Show {hidden} more {hidden === 1 ? "source" : "sources"}
        </button>
      )}
    </Block>
  );
}

/** What Learn picks from: how deep, the person's fields and topics. */
function PickedFrom({
  settings,
  settingsOpen,
  settingsId,
  onChangeSettings,
}: {
  settings: LearnSettings;
  settingsOpen: boolean;
  settingsId: string;
  onChangeSettings: () => void;
}) {
  const fields = settings.groups.map((group) => group.label);
  return (
    <Block title="Picked from">
      <p className="mt-2.5 text-[0.90625rem] text-ink-2">
        How deep:{" "}
        <b className="font-semibold text-ink">{DEPTH_WORDS[settings.depth]}</b>.
        {fields.length > 0 && (
          <>
            {" "}
            {fields.length === 1 ? "Your field" : "Your fields"}:{" "}
            <b className="font-semibold text-ink">{fields.join(" and ")}</b>.
          </>
        )}
      </p>
      {settings.topics.length > 0 && (
        <ul aria-label="Your topics" className="mt-3 flex flex-wrap gap-1.5">
          {settings.topics.map((topic) => (
            <li
              key={topic}
              className="rounded-[2px] px-2 pb-1 pt-[0.1875rem] text-[0.84375rem] font-medium text-ink-2 shadow-[inset_0_0_0_1.25px_var(--ink-3)]"
            >
              {topic}
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        aria-expanded={settingsOpen}
        aria-controls={settingsId}
        onClick={onChangeSettings}
        className={cn(textButton, "mt-2")}
      >
        Daily Read settings
      </button>
    </Block>
  );
}

/**
 * Beside the edition: where today's posts came from, what Learn picks from (and the way
 * to change it), and Saved. Below the list on narrower screens.
 */
export function EditionAside({
  posts,
  settings,
  savedCount,
  onSaved,
  inSaved,
  settingsOpen,
  settingsId,
  onChangeSettings,
}: {
  posts: Post[];
  settings: LearnSettings | undefined;
  savedCount: number | undefined;
  /** Switch to Saved (or back to today's edition, from Saved). */
  onSaved: () => void;
  inSaved: boolean;
  settingsOpen: boolean;
  settingsId: string;
  onChangeSettings: () => void;
}) {
  return (
    <aside
      aria-label="About this edition"
      className="grid h-full content-start gap-8 md:grid-cols-[repeat(auto-fit,minmax(16.25rem,1fr))] xl:grid-cols-1 xl:gap-10"
    >
      {posts.length > 0 && <SourcesToday posts={posts} />}
      {/* What it's picked from and Saved stay in view beside a long edition. */}
      <div className="grid content-start gap-8 xl:sticky xl:top-6 xl:gap-10">
        {settings && (
          <PickedFrom
            settings={settings}
            settingsOpen={settingsOpen}
            settingsId={settingsId}
            onChangeSettings={onChangeSettings}
          />
        )}
        <Block
          title="Saved"
          extra={
            savedCount ? (
              <span aria-hidden className="sticker">
                {savedCount}
              </span>
            ) : null
          }
        >
          <p className="mt-2.5 text-[0.90625rem] text-ink-2">
            Saved posts stay until you remove them.
          </p>
          <button
            type="button"
            onClick={onSaved}
            className={cn(textButton, "mt-1")}
          >
            {inSaved ? "Back to today's edition" : "See saved posts"}
          </button>
        </Block>
      </div>
    </aside>
  );
}
