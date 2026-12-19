import { ArrowDown, ArrowUpRight, Check } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Misregistered } from "@/components/riso/Misregistered";
import { cn } from "@/lib/cn";
import type { Kit } from "../api";
import { siteName } from "../options";
import { isApplied } from "../status";
import type { Progress } from "../progress";
import { AppliedAction } from "./AppliedAction";

export type DocumentTab = "resume" | "letter";

/**
 * The step's numeral: printed in both plates, off register, for the next step; in
 * riso black for the ones after; a teal check once it's done.
 */
function StepFigure({
  number,
  done,
  next,
}: {
  number: number;
  done: boolean;
  next: boolean;
}) {
  if (done)
    return (
      <span
        aria-hidden
        className="grid size-11 shrink-0 place-items-center rounded-full bg-teal-deep text-on-deep"
      >
        <Check className="size-6" strokeWidth={3} />
      </span>
    );
  if (next)
    return (
      <span aria-hidden className="w-11 shrink-0 text-center">
        <Misregistered
          text={String(number)}
          className="text-[3rem] font-extrabold leading-[0.85]"
        />
      </span>
    );
  return (
    <span
      aria-hidden
      className="type-figure block w-11 shrink-0 text-center text-[3rem] leading-[0.85] text-ink-3"
    >
      {number}
    </span>
  );
}

/**
 * One step, opening under its rule: teal once done, pink for the next step, dotted for
 * the ones after. Side by side the four rules read as the application's progress.
 */
function Step({
  number,
  title,
  text,
  done,
  next,
  children,
}: {
  number: number;
  title: string;
  text: string;
  done: boolean;
  next: boolean;
  children: ReactNode;
}) {
  return (
    <li
      className={cn(
        "relative flex flex-col gap-3 pt-5",
        !done && !next && "rule-dots-top",
      )}
    >
      {(done || next) && (
        <span
          aria-hidden
          className={cn(
            "ink-speckle absolute inset-x-0 top-0 h-[3px]",
            done ? "bg-teal" : "bg-pink",
          )}
        />
      )}
      <div className="flex items-start gap-3.5">
        <StepFigure number={number} done={done} next={next} />
        <div className="min-w-0 flex-1 pt-0.5">
          <h3
            className={cn(
              "text-[1.0625rem] font-semibold leading-snug",
              done && "text-ink-2",
            )}
          >
            <span className="sr-only">
              Step {number}
              {done ? ", done" : next ? ", next" : ""}:{" "}
            </span>
            {title}
          </h3>
          <p className="mt-0.5 text-[0.875rem] text-ink-2">{text}</p>
        </div>
      </div>
      <div className="mt-auto flex flex-wrap gap-2">{children}</div>
    </li>
  );
}

/**
 * What to do with a prepared application, in order. The first two steps open the CV and
 * the cover letter below; each step ticks itself when it's done. Only the next step's
 * button is the primary one.
 */
export function ApplySteps({
  kit,
  progress,
  onOpen,
  onSite,
}: {
  kit: Kit;
  progress: Progress;
  onOpen: (tab: DocumentTab) => void;
  onSite: () => void;
}) {
  const site = siteName(kit.job_url);
  const applied = isApplied(kit);
  const done = [
    progress.cv || applied,
    progress.letter || applied,
    progress.site || applied,
    applied,
  ];
  const finished = done.filter(Boolean).length;
  const next = done.indexOf(false);

  return (
    <section aria-labelledby="steps-heading">
      <h2
        id="steps-heading"
        className="type-heading flex flex-wrap items-baseline gap-x-3 gap-y-1"
      >
        Four steps to apply
        <span className="text-[0.9375rem] font-semibold text-ink-2 [font-family:var(--face-body)] [font-stretch:100%]">
          {finished === 4 ? "All done" : `${finished} of 4 done`}
        </span>
      </h2>
      <ol className="mt-5 grid gap-x-7 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
        <Step
          number={1}
          title="Check your CV"
          text="Read it, change anything, then download the PDF."
          done={done[0]!}
          next={next === 0}
        >
          <Button
            size="sm"
            variant={next === 0 ? "primary" : "secondary"}
            icon={<ArrowDown className="size-3.5" />}
            onClick={() => onOpen("resume")}
          >
            Open my CV
          </Button>
        </Step>
        <Step
          number={2}
          title="Check your cover letter"
          text="Make it sound like you. Copy it or download it."
          done={done[1]!}
          next={next === 1}
        >
          <Button
            size="sm"
            variant={next === 1 ? "primary" : "secondary"}
            icon={<ArrowDown className="size-3.5" />}
            onClick={() => onOpen("letter")}
          >
            Open my cover letter
          </Button>
        </Step>
        <Step
          number={3}
          title={`Apply on ${site}`}
          text="Attach your CV, and paste the cover letter if they ask for one."
          done={done[2]!}
          next={next === 2}
        >
          {kit.job_url.startsWith("http") ? (
            <Button
              size="sm"
              variant={next === 2 ? "primary" : "secondary"}
              asChild
            >
              <a
                href={kit.job_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onSite}
              >
                Open the job ad
                <ArrowUpRight className="size-3.5" aria-hidden />
                <span className="sr-only">(opens {site})</span>
              </a>
            </Button>
          ) : (
            <span className="text-[0.875rem] text-ink-2">
              Use the link you found the job with.
            </span>
          )}
        </Step>
        <Step
          number={4}
          title="Mark as applied"
          text="Tailr reminds you to follow up after a week."
          done={done[3]!}
          next={next === 3}
        >
          <AppliedAction kit={kit} primary={next === 3} />
        </Step>
      </ol>
    </section>
  );
}
