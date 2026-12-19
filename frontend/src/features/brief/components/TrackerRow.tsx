import { Link } from "react-router";
import { toast } from "sonner";
import { useTrack } from "@/features/tracker/api";
import { STAGE_LABEL } from "@/features/tracker/stages";
import type { MatchDetail } from "../api";

const textLink =
  "font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal disabled:text-ink-3 disabled:no-underline";

function shortDate(iso: string): string {
  return new Intl.DateTimeFormat("en-MY", {
    day: "numeric",
    month: "short",
  }).format(new Date(iso));
}

/**
 * Where this job stands in Applications: its stage label and a way in. Once you've
 * applied, the day is pressed on as a rubber stamp.
 */
export function TrackerRow({ match }: { match: MatchDetail }) {
  const track = useTrack();
  const application = match.application;
  const fail = (error: Error) => toast.error(error.message);

  if (!application) {
    return (
      <p className="text-[0.9375rem] text-ink-2">
        Not in your applications yet.{" "}
        <button
          type="button"
          className={textLink}
          disabled={track.isPending}
          onClick={() =>
            track.mutate(
              { match_id: match.id },
              {
                onSuccess: () => toast.success("Added to Applications."),
                onError: fail,
              },
            )
          }
        >
          Add it
        </button>
      </p>
    );
  }

  const stage = application.stage === "rejected" ? "closed" : application.stage;
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="type-label text-ink-2">In your applications</p>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.9375rem]">
          <span data-stage={stage} className="index-tab type-tab">
            {STAGE_LABEL[application.stage]}
          </span>
          <Link to={`/applications/${application.id}`} className={textLink}>
            See it in Applications
          </Link>
        </p>
      </div>
      {application.applied_at && (
        <span className="rubber-stamp mr-1 shrink-0">
          <small>Applied</small>
          <b>{shortDate(application.applied_at)}</b>
        </span>
      )}
    </div>
  );
}
