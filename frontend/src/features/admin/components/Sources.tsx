import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import type { Overview } from "../api";
import { sourceLabel, sourceTone } from "../format";

/** Healthy prints teal, worth a look on a pink edge, failing solid deep pink. */
const TONE = {
  good: {
    label: "Healthy",
    icon: CircleCheck,
    className:
      "[--label-bg:var(--teal-tint)] [--label-edge:var(--teal-deep)] [--label-fg:var(--ink)]",
  },
  warn: {
    label: "Worth a look",
    icon: TriangleAlert,
    className: "[--label-edge:var(--pink)] [--label-fg:var(--ink)]",
  },
  bad: {
    label: "Failing",
    icon: CircleAlert,
    className:
      "[--label-bg:var(--pink-deep)] [--label-edge:var(--pink-deep)] [--label-fg:var(--on-deep)]",
  },
} as const;

/** Each job site's searches in the last 24 hours: did they work, and did they find anything? */
export function Sources({ sources }: { sources: Overview["sources"] }) {
  if (!sources.length)
    return (
      <p className="text-[0.9375rem] text-ink-2">
        No job-site searches in the last 24 hours. Tailr searches during each
        daily job update.
      </p>
    );
  return (
    <ul className="grid sm:grid-cols-2 sm:gap-x-8">
      {sources.map((source) => {
        const tone = TONE[sourceTone(source)];
        return (
          <li key={source.source} className="rule-dots py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{sourceLabel(source.source)}</p>
              <p className={cn("label-chip", tone.className)}>
                <tone.icon className="size-3.5" aria-hidden />
                {tone.label}
              </p>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-[0.8125rem]">
              {[
                { label: "Searches", value: source.runs },
                { label: "Failed", value: source.failed },
                { label: "Found none", value: source.empty },
              ].map((item) => (
                <div key={item.label}>
                  <dt className="text-ink-2">{item.label}</dt>
                  <dd className="type-figure text-[1.375rem] leading-tight text-ink">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[0.8125rem] text-ink-2">
              {source.last_ok_at
                ? `Last found jobs ${relativeTime(source.last_ok_at)}`
                : "Hasn't found jobs recently"}
            </p>
            {source.last_error && (
              <p className="mt-1 text-[0.8125rem] text-ink-2 [overflow-wrap:anywhere]">
                Last error: {source.last_error}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
