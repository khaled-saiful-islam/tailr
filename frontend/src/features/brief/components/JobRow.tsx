import { Bookmark, BookmarkCheck, Undo2, X } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { IconButton } from "@/components/ui/controls";
import { fitLabel, fitLevel } from "@/components/ui/fit";
import { FitTape } from "@/components/ui/FitTape";
import { useUpdateMatch, type Match } from "../api";
import { lowestPart, whereAndPay } from "../format";
import { NewSticker, ShortAdMark } from "./marks";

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
        className={saved ? "text-teal-deep" : undefined}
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

/**
 * The match, printed: the fit wording and a big figure over the tape, every row's tape the
 * same length so jobs compare at a glance. A part well below the rest is named under it.
 */
function RowMatch({ match }: { match: Match }) {
  const low = lowestPart(match.parts);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-2 gap-y-1.5">
      <span className="type-label pb-0.5 text-ink-2">
        {fitLabel[fitLevel(match.score)]}
      </span>
      <span
        aria-hidden
        className="type-figure text-[2.25rem] leading-[0.78] text-ink"
      >
        {match.score}
        <span className="ml-px text-[0.55em]">%</span>
      </span>
      <FitTape score={match.score} size="row" className="col-span-2" />
      {low && (
        <p className="col-span-2 text-[0.8125rem] font-semibold text-pink-deep">
          {low.label} only {low.value}%
        </p>
      )}
    </div>
  );
}

/**
 * One job on a dotted rule: the title (and a New sticker), who and where, and Tailr's
 * one-line take on it; then the match. On phones the match runs under the words. The
 * whole row opens the job.
 */
export function JobRow({ match }: { match: Match }) {
  const take = match.review?.headline;
  return (
    <li className="rule-dots group relative">
      <div className="-mx-2 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 rounded-[2px] px-2 pb-6 pt-5 transition-colors duration-150 group-hover:bg-surface-2/70 sm:grid-cols-[minmax(0,1fr)_minmax(11rem,15rem)_auto] sm:gap-x-8">
        <div className="min-w-0">
          <h3 className="text-[1.0625rem] font-semibold leading-snug">
            <Link
              to={`/jobs/${match.id}`}
              className="no-underline after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-[3px] focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus group-hover:underline"
            >
              {match.job.title}
            </Link>
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.9375rem] font-medium">
            {match.job.company}
            {match.status === "new" && <NewSticker />}
            {match.job.short_ad && <ShortAdMark />}
          </p>
          <p className="text-[0.875rem] text-ink-3">{whereAndPay(match.job)}</p>
        </div>
        {take && (
          <p className="col-span-2 max-w-[38rem] text-[0.9375rem] leading-normal text-ink-2 sm:col-span-1 sm:col-start-1 sm:row-start-2">
            <span className="font-semibold text-teal-deep">Tailr's take: </span>
            {take}
          </p>
        )}
        <div className="col-span-2 mt-2 sm:col-span-1 sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-0 sm:pt-1">
          <RowMatch match={match} />
        </div>
        <div className="relative z-10 -my-1.5 flex col-start-2 row-start-1 sm:col-start-3">
          <RowActions match={match} />
        </div>
      </div>
    </li>
  );
}
