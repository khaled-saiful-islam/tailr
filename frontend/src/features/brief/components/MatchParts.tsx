import { ArrowUpRight, Bookmark, BookmarkCheck, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import { useUpdateMatch, type Match } from "../api";
import {
  WORK_MODE,
  foundLabel,
  payLabel,
  placeLabel,
  sourceLabel,
} from "../format";

/** Place, mode, pay, when it was posted and when Tailr found it, as quiet text that wraps. */
export function MatchMeta({
  match,
  className,
}: {
  match: Match;
  className?: string;
}) {
  const job = match.job;
  const posted = job.posted_at ? relativeTime(job.posted_at) : job.posted_text;
  const place = placeLabel(job.location);
  const mode = job.work_mode ? WORK_MODE[job.work_mode] : null;
  const items = [
    place,
    mode && mode !== place ? mode : null,
    payLabel(job),
    posted ? `${sourceLabel(job.source)}, ${posted}` : sourceLabel(job.source),
    foundLabel(match),
  ].filter(Boolean);
  return (
    <p
      className={cn(
        "flex flex-wrap gap-x-3 gap-y-0.5 text-[0.875rem] text-ink-2",
        className,
      )}
    >
      {items.map((item) => (
        <span key={item}>{item}</span>
      ))}
    </p>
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
            <BookmarkCheck className="size-4 text-hue-jobs-text" />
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
      <Button
        size="sm"
        variant="ghost"
        icon={<ArrowUpRight className="size-4" />}
        asChild
      >
        <a href={match.job.url} target="_blank" rel="noreferrer">
          View on {sourceLabel(match.job.source)}
        </a>
      </Button>
    </div>
  );
}
