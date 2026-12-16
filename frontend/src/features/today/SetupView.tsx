import { Check, ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { useMe } from "@/features/auth/api";
import { cn } from "@/lib/cn";
import { ExampleJobs, HowItWorks } from "./HowItWorks";

type Status = "done" | "next" | "later";

interface Step {
  title: string;
  body: string;
  status: Status;
  /** Where the step is done: every step opens its page, whatever its status. */
  to: string;
}

const STATUS_WORD: Record<Status, string> = {
  done: "Done",
  next: "Next",
  later: "Later",
};

/** A step's number in condensed figures, or a check once it's done. */
function StepFigure({ number, status }: { number: number; status: Status }) {
  if (status === "done")
    return (
      <span className="grid size-9 place-items-center rounded-full bg-fit-strong text-canvas">
        <Check className="size-[18px]" strokeWidth={3} aria-hidden />
      </span>
    );
  return (
    <span
      aria-hidden
      className={cn(
        "type-figure block w-9 text-center text-[2.25rem] leading-none",
        status === "later" && "text-ink-3",
      )}
    >
      {number}
    </span>
  );
}

function StepRow({ step, number }: { step: Step; number: number }) {
  return (
    <li className="border-b border-line">
      <Link
        to={step.to}
        className="group grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-start gap-x-5 py-5 transition-colors hover:bg-surface-2/60 sm:-mx-2 sm:px-2"
      >
        <StepFigure number={number} status={step.status} />
        <span className="min-w-0">
          <span
            className={cn(
              "block text-[1.125rem] font-semibold leading-snug group-hover:underline",
              step.status === "later" && "text-ink-2",
            )}
          >
            <span className="sr-only">
              Step {number}, {STATUS_WORD[step.status].toLowerCase()}:{" "}
            </span>
            {step.title}
          </span>
          <span className="mt-1 block max-w-[36rem] text-ink-2">
            {step.body}
          </span>
        </span>
        <span
          aria-hidden
          className={cn(
            "type-tab flex items-center gap-1 pt-1.5",
            step.status === "next" ? "text-ink" : "text-ink-2",
          )}
        >
          {STATUS_WORD[step.status]}
          <ChevronRight
            className="size-4 transition-transform group-hover:translate-x-0.5"
            strokeWidth={2.5}
          />
        </span>
      </Link>
    </li>
  );
}

/**
 * Home for a new account, laid out like Home itself: one fact headline, the one next step as
 * the button, the three steps as a checklist, and how Tailr works beside it.
 */
export function SetupView() {
  const { data: user } = useMe();
  const stage = user?.onboarding_step ?? "import";
  const cvDone = stage === "radar" || stage === "done";

  const steps: Step[] = [
    {
      title: "Add your CV",
      body: cvDone
        ? "Your profile is in. Change it any time under Profile."
        : "Upload it and Tailr fills in your profile for you. No CV? Type in your name, the job you do or want and a few skills: that's enough to start.",
      status: cvDone ? "done" : "next",
      to: cvDone ? "/profile" : "/profile/import",
    },
    {
      title: "Tell Tailr what job you want",
      body: "The roles, places and pay you're after. Tailr only looks for jobs like these.",
      status: cvDone ? "next" : "later",
      to: "/preferences",
    },
    {
      title: "See your jobs",
      body: "Tailr searches LinkedIn and JobStreet and shows every job on your Jobs page, best match first. It searches again every morning.",
      status: "later",
      to: "/jobs",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[80rem] px-5 pb-16 pt-8 sm:px-8 lg:px-10 xl:px-16 lg:pt-12">
      <header className="max-w-[52rem]">
        <h1 className="type-display">Let's find your first jobs.</h1>
        <p className="mt-4 text-[1.1875rem] leading-relaxed text-ink-2">
          Three steps, about five minutes. Then Tailr brings you jobs that
          match, every morning.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
          {cvDone ? (
            <Button asChild size="lg">
              <Link to="/preferences">Set up your search</Link>
            </Button>
          ) : (
            <>
              <Button asChild size="lg">
                <Link to="/profile/import">
                  {stage === "review"
                    ? "Finish checking your CV"
                    : "Upload your CV"}
                </Link>
              </Button>
              <Link
                to="/profile"
                className="font-semibold text-primary underline decoration-[1.5px] underline-offset-4 dark:text-ink"
              >
                No CV? Type it in
              </Link>
            </>
          )}
        </div>
      </header>

      <div className="mt-12 grid gap-x-12 gap-y-12 lg:grid-cols-12">
        <section aria-labelledby="start-heading" className="lg:col-span-7">
          <h2
            id="start-heading"
            className="type-heading flex items-baseline gap-2.5 border-b-2 border-ink pb-3"
          >
            Get started
            <span className="type-figure text-base text-ink-2">
              {cvDone ? "1 of 3 done" : "0 of 3 done"}
            </span>
          </h2>
          <ol>
            {steps.map((step, index) => (
              <StepRow key={step.title} step={step} number={index + 1} />
            ))}
          </ol>
        </section>

        <div className="flex flex-col gap-12 lg:col-span-5 lg:border-l lg:border-line lg:pl-12">
          <HowItWorks />
          <ExampleJobs />
        </div>
      </div>
    </div>
  );
}
