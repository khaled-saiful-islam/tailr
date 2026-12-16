import { Link } from "react-router";
import { toast } from "sonner";
import { useTrack } from "@/features/tracker/api";
import { STAGE_LABEL } from "@/features/tracker/stages";
import type { MatchDetail } from "../api";

const textButton =
  "font-semibold text-chalk hover:underline disabled:text-ink-3 disabled:no-underline";

/** Where this job stands in Applications: its stage tab and a way in. */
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
          className={textButton}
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
    <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.9375rem] text-ink-2">
      <span data-stage={stage} className="index-tab type-tab">
        {STAGE_LABEL[application.stage]}
      </span>
      <Link
        to={`/applications/${application.id}`}
        className="font-semibold text-chalk hover:underline"
      >
        See it in Applications
      </Link>
    </p>
  );
}
