import {
  ArrowUpRight,
  Banknote,
  Bookmark,
  BookmarkCheck,
  CalendarDays,
  MapPin,
  Search,
  Undo2,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import { useUpdateMatch, type Match } from "../api";
import { foundLabel, payLabel, placeLine, sourceLabel } from "../format";

/**
 * Where, pay, when it was posted and when Tailr found it: each fact behind a small teal
 * icon, wrapping as a line of print rather than a row of dots.
 */
export function MatchMeta({
  match,
  className,
}: {
  match: Match;
  className?: string;
}) {
  const job = match.job;
  const posted = job.posted_at ? relativeTime(job.posted_at) : job.posted_text;
  const source = sourceLabel(job.source);
  // A site with short ads tells when the ad was last updated, not when it was first posted.
  const when = job.short_ad ? "Updated" : "Posted";
  const items: [LucideIcon, string][] = [
    [MapPin, placeLine(job) ?? "Place not listed"],
    [Banknote, payLabel(job) ?? "Pay not listed"],
    [
      CalendarDays,
      posted ? `${when} on ${source} ${posted}` : `${when} on ${source}`,
    ],
    [Search, foundLabel(match)],
  ];
  return (
    <ul
      className={cn(
        "flex flex-wrap gap-x-5 gap-y-1.5 text-[0.9375rem] text-ink-2",
        className,
      )}
    >
      {items.map(([Icon, text]) => (
        <li key={text} className="flex items-center gap-1.5">
          <Icon className="size-4 shrink-0 text-teal-deep" aria-hidden />
          {text}
        </li>
      ))}
    </ul>
  );
}

/** Save, hide ("not interested") and open on the job site: quiet, so the page keeps one primary action. */
export function MatchActions({
  match,
  className,
}: {
  match: Match;
  className?: string;
}) {
  const update = useUpdateMatch();
  const saved = match.status === "saved";
  const hidden = match.status === "dismissed";
  return (
    <div className={cn("-ml-3 flex flex-wrap items-center gap-1", className)}>
      <Button
        size="sm"
        variant="ghost"
        icon={
          saved ? (
            <BookmarkCheck className="size-4 text-teal-deep" />
          ) : (
            <Bookmark className="size-4" />
          )
        }
        onClick={() =>
          update.mutate({ id: match.id, status: saved ? "seen" : "saved" })
        }
        aria-pressed={saved}
      >
        {saved ? "Saved" : "Save job"}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        icon={hidden ? <Undo2 className="size-4" /> : <X className="size-4" />}
        onClick={() =>
          update.mutate({ id: match.id, status: hidden ? "seen" : "dismissed" })
        }
      >
        {hidden ? "Show it in my jobs again" : "Not interested"}
      </Button>
      <Button size="sm" variant="ghost" asChild>
        <a href={match.job.url} target="_blank" rel="noopener noreferrer">
          <ArrowUpRight className="size-4" aria-hidden />
          View on {sourceLabel(match.job.source)}
        </a>
      </Button>
    </div>
  );
}
