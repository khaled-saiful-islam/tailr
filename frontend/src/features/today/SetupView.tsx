import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { useMe } from "@/features/auth/api";
import { JOB_SITES } from "@/lib/jobSites";
import { HomeSection } from "./HomeSection";
import { HeadlineText, HomeHero } from "./HomeHero";
import { ExampleJobs, HowItWorks } from "./HowItWorks";
import { NewInLearn } from "./NewInLearn";
import { RubberStamp } from "./RubberStamp";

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

/** One step as a whole-row link, stamped with where it stands; the next one on the pink pad. */
function StepRow({ step, number }: { step: Step; number: number }) {
  return (
    <li className="rule-dots">
      <Link
        to={step.to}
        className="hover-lift group grid grid-cols-[62px_minmax(0,1fr)] items-start gap-4 pb-[17px] pt-[15px] no-underline md:grid-cols-[78px_minmax(0,1fr)] md:gap-[22px]"
      >
        <RubberStamp
          small={`Step ${number}`}
          bold={STATUS_WORD[step.status]}
          pink={step.status === "next"}
          className={step.status === "later" ? "opacity-70" : undefined}
        />
        <span className="min-w-0">
          <span className="mb-[3px] block text-[1.125rem] font-semibold leading-[1.3] decoration-pink decoration-2 underline-offset-[0.22em] group-hover:underline">
            <span className="sr-only">
              Step {number}, {STATUS_WORD[step.status].toLowerCase()}:{" "}
            </span>
            {step.title}
          </span>
          <span className="block max-w-[52ch] text-[0.9375rem] leading-normal text-ink-2">
            {step.body}
          </span>
          <span
            aria-hidden
            className="mt-2 inline-flex items-center gap-1 text-[0.875rem] font-semibold"
          >
            {step.status === "done" ? "Change it" : "Open"}
            <ArrowRight className="size-4" />
          </span>
        </span>
      </Link>
    </li>
  );
}

function stepsFor(cvDone: boolean): Step[] {
  return [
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
      body: `Tailr searches ${JOB_SITES} and shows every job on your Jobs page, best match first. It searches again every morning.`,
      status: "later",
      to: "/jobs",
    },
  ];
}

/** The one next thing, as the page's primary button, and the way in without a CV. */
function NextAction({ stage }: { stage: string }) {
  if (stage === "radar" || stage === "done")
    return (
      <Button asChild size="lg">
        <Link to="/preferences">Set up your search</Link>
      </Button>
    );
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <Button asChild size="lg">
        <Link to="/profile/import">
          {stage === "review" ? "Finish checking your CV" : "Upload your CV"}
        </Link>
      </Button>
      <Button asChild variant="link">
        <Link to="/profile">No CV? Type it in</Link>
      </Button>
    </div>
  );
}

/**
 * Home for a new account, printed like Home itself: the date and one fact headline with the
 * next step as its button, how Tailr works beside it, then the three steps, what the Jobs
 * page will look like, and today's Learn, so the first visit is never empty.
 */
export function SetupView() {
  const { data: user } = useMe();
  const stage = user?.onboarding_step ?? "import";
  const cvDone = stage === "radar" || stage === "done";
  const steps = stepsFor(cvDone);

  return (
    <>
      <HomeHero
        title={
          <HeadlineText
            headline={{
              before: "Let's find your ",
              mark: "first jobs",
              after: ".",
            }}
          />
        }
        lede="Three steps, about five minutes. Then Tailr brings you jobs that match, every morning."
        below={<NextAction stage={stage} />}
        ticket={<HowItWorks />}
      />
      <div className="page-wrap grid grid-cols-1 gap-y-10 pb-[72px] md:gap-y-11 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-x-11 xl:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,3fr)]">
        <HomeSection
          id="start-heading"
          title="Get started"
          count={cvDone ? 2 : 3}
        >
          <p className="mt-1 text-[0.90625rem] text-ink-2">
            {cvDone ? "1 of 3 done." : "0 of 3 done."}
          </p>
          <ol>
            {steps.map((step, index) => (
              <StepRow key={step.title} step={step} number={index + 1} />
            ))}
          </ol>
        </HomeSection>
        <ExampleJobs />
        <NewInLearn firstDay={cvDone} className="lg:col-span-2 xl:col-span-1" />
      </div>
    </>
  );
}
