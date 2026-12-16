import { ChevronRight, CircleAlert, ExternalLink } from "lucide-react";
import { Link } from "react-router";
import { FitTape } from "@/components/ui/FitTape";
import { sentStamp } from "@/features/tracker/dates";
import { STAGE_LABEL } from "@/features/tracker/stages";
import type { Kit } from "../api";
import { siteName } from "../options";
import { isApplied } from "../status";

/**
 * Where the application stands, in the folder's marks: a stage tab while it's being
 * written or checked, the violet date stamp once it's sent, a stage tab after that.
 */
function StatusMark({ kit }: { kit: Kit }) {
  const application = kit.application;
  if (kit.status === "failed")
    return (
      <span className="inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold text-pin">
        <CircleAlert className="size-4" aria-hidden />
        Didn't finish
      </span>
    );
  if (kit.status === "building")
    return (
      <span data-stage="preparing" className="index-tab type-tab">
        Being written
      </span>
    );
  if (application && isApplied(kit)) {
    const stamp =
      application.stage === "applied"
        ? sentStamp(application.applied_at)
        : null;
    if (stamp) return <span className="date-stamp">{stamp}</span>;
    const stage =
      application.stage === "rejected" ? "closed" : application.stage;
    return (
      <span data-stage={stage} className="index-tab type-tab">
        {STAGE_LABEL[application.stage]}
      </span>
    );
  }
  return (
    <span data-stage="preparing" className="index-tab type-tab">
      Ready to check and send
    </span>
  );
}

function Crumb({ to, children }: { to: string; children: string }) {
  return (
    <li className="flex min-w-0 items-center gap-1.5">
      <Link
        to={to}
        className="font-semibold text-ink-2 [overflow-wrap:anywhere] underline-offset-4 hover:text-ink hover:underline"
      >
        {children}
      </Link>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-3" />
    </li>
  );
}

/** Where you are (Jobs › the job › Your application), then the job and where it stands. */
export function KitHeader({ kit }: { kit: Kit }) {
  const site = siteName(kit.job_url);
  return (
    <>
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.9375rem]">
          <Crumb to="/jobs">Jobs</Crumb>
          {kit.match_id && (
            <Crumb to={`/jobs/${kit.match_id}`}>{kit.job_title}</Crumb>
          )}
          <li aria-current="page" className="font-semibold text-ink">
            Your application
          </li>
        </ol>
      </nav>

      <header className="mt-6 grid items-end gap-x-10 gap-y-5 border-b-2 border-ink pb-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <h1 className="type-title">
            <span className="sr-only">Your application for </span>
            {kit.job_title}
            <span className="mt-1 block text-[0.55em] font-[650] text-ink-2 [font-stretch:85%]">
              at {kit.company}
            </span>
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <StatusMark kit={kit} />
            {kit.job_url.startsWith("http") && (
              <a
                href={kit.job_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[0.9375rem] font-semibold text-chalk underline-offset-4 hover:underline"
              >
                View the ad on {site}
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            )}
          </div>
        </div>
        {kit.score !== null && <FitTape score={kit.score} showLabel />}
      </header>
    </>
  );
}
