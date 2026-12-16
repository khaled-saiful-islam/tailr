import { Bookmark, BookmarkCheck, Undo2, X } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { IconButton } from "@/components/ui/controls";
import { FitTape } from "@/components/ui/FitTape";
import { useUpdateMatch, type Match } from "../api";
import { jobParts } from "../format";

type Settable = "saved" | "dismissed" | "seen" | "new";

/** Save, hide (with undo, since hidden jobs sit out of sight) or show again. */
function RowActions({ match }: { match: Match }) {
  const update = useUpdateMatch();
  const set = (status: Settable) => update.mutate({ id: match.id, status });

  if (match.status === "dismissed") {
    return (
      <IconButton label="Show again" onClick={() => set("seen")}>
        <Undo2 className="size-[18px]" />
      </IconButton>
    );
  }
  const saved = match.status === "saved";
  const before: Settable = match.status;
  const hide = () => {
    set("dismissed");
    toast("Job hidden", {
      description: match.job.title,
      action: { label: "Undo", onClick: () => set(before) },
    });
  };
  return (
    <>
      <IconButton
        label={saved ? "Saved: remove from saved" : "Save job"}
        aria-pressed={saved}
        onClick={() => set(saved ? "seen" : "saved")}
        className={saved ? "text-hue-jobs-text" : undefined}
      >
        {saved ? (
          <BookmarkCheck className="size-[18px]" />
        ) : (
          <Bookmark className="size-[18px]" />
        )}
      </IconButton>
      <IconButton label="Not interested: hide this job" onClick={hide}>
        <X className="size-[18px]" />
      </IconButton>
    </>
  );
}

/** Who, where and pay; lines break between the parts, not inside "RM 9,000". */
function JobLine({ job }: { job: Match["job"] }) {
  const parts = jobParts(job);
  return (
    <p className="mt-0.5 text-[0.875rem] text-ink-2">
      {parts.map((part, index) => (
        <span key={`${index}-${part}`}>
          <span className="inline-block">
            {part}
            {index < parts.length - 1 && "\u00a0·"}
          </span>{" "}
        </span>
      ))}
    </p>
  );
}

/**
 * One job on a hairline: title (and a New mark) with who, where and pay, then the match:
 * every row's tape has the same length in its own column, so jobs compare at a glance.
 * On phones the tape runs under the title. The whole row opens the job.
 */
export function JobRow({ match }: { match: Match }) {
  return (
    <li className="group relative border-b border-line">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2.5 py-4 transition-colors group-hover:bg-surface-2/60 sm:grid-cols-[minmax(0,1fr)_13rem_auto] sm:items-center sm:gap-x-6 sm:px-2">
        <div className="min-w-0">
          <Link
            to={`/jobs/${match.id}`}
            className="font-semibold leading-snug after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-chalk"
          >
            <span className="group-hover:underline">{match.job.title}</span>
            {match.status === "new" && (
              <span className="type-tab ml-2 align-[0.1em] text-hue-jobs-text">
                New
              </span>
            )}
          </Link>
          <JobLine job={match.job} />
        </div>
        <div className="col-span-2 row-start-2 flex items-center gap-3 sm:col-span-1 sm:col-start-2 sm:row-start-1">
          <FitTape score={match.score} size="row" className="flex-1" />
          <span
            aria-hidden
            className="type-figure min-w-[3.5ch] text-right text-xl leading-none"
          >
            {match.score}%
          </span>
        </div>
        <div className="relative z-10 -my-1.5 flex col-start-2 row-start-1 sm:col-start-3">
          <RowActions match={match} />
        </div>
      </div>
    </li>
  );
}
