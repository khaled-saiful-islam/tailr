import { ArrowUpRight, ChevronRight, CircleAlert } from "lucide-react";
import { Link } from "react-router";
import { FitTape } from "@/components/ui/FitTape";
import { RubberStamp } from "@/features/tracker/components/SentStamp";
import { InkSticker } from "@/features/tracker/components/Sticker";
import { inkOf, STAGE_LABEL } from "@/features/tracker/stages";
import type { Kit } from "../api";
import { siteName } from "../options";
import { isApplied } from "../status";

/**
 * Where the application stands, printed: a teal chip while it's being written, a pink
 * sticker once it's ready to send, the rubber stamp once it's sent, a stage chip after.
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
    if (application.stage === "applied" && application.applied_at)
      return (
        <RubberStamp
          word="Applied"
          iso={application.applied_at}
          className="my-1"
        />
      );
    return (
      <span
        data-stage={inkOf(application.stage)}
        className="index-tab type-tab"
      >
        {STAGE_LABEL[application.stage]}
      </span>
    );
  }
  return <InkSticker className="text-[0.875rem]">Ready to send</InkSticker>;
}

function Crumb({ to, children }: { to: string; children: string }) {
  return (
    <li className="flex min-w-0 items-center gap-1.5">
      <Link
        to={to}
        className="font-semibold text-ink-2 decoration-pink decoration-2 underline-offset-[0.3em] [overflow-wrap:anywhere] hover:text-ink hover:underline"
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

      <header className="mt-6 grid items-end gap-x-12 gap-y-7 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,22rem)]">
        <div className="min-w-0">
          <h1 className="type-title">
            <span className="sr-only">Your application for </span>
            {kit.job_title}
            <span className="mt-1.5 block text-[0.55em] font-[700] text-ink-2">
              at {kit.company}
            </span>
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
            <StatusMark kit={kit} />
            {kit.job_url.startsWith("http") && (
              <a
                href={kit.job_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-1 text-[0.9375rem] font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
              >
                View the ad on {site}
                <ArrowUpRight className="size-4" aria-hidden />
                <span className="sr-only">(opens {site})</span>
              </a>
            )}
          </div>
        </div>
        {kit.score !== null && (
          <div className="pb-1">
            <FitTape score={kit.score} size="lg" />
          </div>
        )}
      </header>
    </>
  );
}
