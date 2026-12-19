import { ArrowRight, ArrowUpRight, Send } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { NowShell, type NowProps } from "./NowShell";
import { PrepareFirst } from "./SavedNow";

/** One step to send it: a small rubber stamp with its number, then what to do. */
function Step({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="rule-dots grid grid-cols-[3.75rem_minmax(0,1fr)] items-center gap-x-5 py-4 first:pt-1">
      <span
        aria-hidden
        className="rubber-stamp min-h-[3.25rem] min-w-[3.75rem] [&_b]:text-[1.375rem]"
      >
        <small>Step</small>
        <b>{n}</b>
      </span>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <p className="min-w-[min(100%,12rem)] flex-1 text-[1.0625rem] font-semibold leading-snug">
          <span className="sr-only">Step {n}: </span>
          {title}
        </p>
        <div className="flex flex-wrap gap-2">{children}</div>
      </div>
    </li>
  );
}

export function PreparingNow({ app, onMove }: NowProps) {
  const kit = app.kit_id;
  if (!kit)
    return (
      <NowShell
        title="Next: prepare your application"
        lead="Tailr writes a CV and cover letter for this job from your real experience."
      >
        <PrepareFirst app={app} />
      </NowShell>
    );
  if (app.kit_status === "building")
    return (
      <NowShell
        title="Tailr is writing your application"
        lead="Your CV and cover letter for this job, from your real experience. About a minute. You can leave this page; Tailr will let you know when it's ready."
      >
        <Button asChild variant="secondary">
          <Link to={`/apply/${kit}`}>
            <Spinner className="size-4" label="Writing" />
            Watch it being written
          </Link>
        </Button>
      </NowShell>
    );
  if (app.kit_status === "failed")
    return (
      <NowShell
        title="Preparing didn't finish"
        lead="Open your application to try again. Nothing you wrote is lost."
      >
        <Button asChild>
          <Link to={`/apply/${kit}`}>
            Open my application <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Button>
      </NowShell>
    );
  return (
    <NowShell
      title="Your application is ready to send"
      lead="Three steps, and the first one is the most important: make sure every line sounds like you."
    >
      <ol>
        <Step n={1} title="Check your CV and cover letter">
          <Button asChild size="sm">
            <Link to={`/apply/${kit}`}>
              Open my application <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Button>
        </Step>
        <Step n={2} title="Send it on the job site">
          <Button asChild variant="secondary" size="sm">
            <a href={app.job.url} target="_blank" rel="noopener noreferrer">
              Open the job ad <ArrowUpRight className="size-4" aria-hidden />
            </a>
          </Button>
        </Step>
        <Step n={3} title="Tell Tailr it's sent">
          <Button
            variant="secondary"
            size="sm"
            icon={<Send className="size-3.5" />}
            onClick={() => onMove("applied")}
          >
            Mark as sent
          </Button>
        </Step>
      </ol>
    </NowShell>
  );
}
