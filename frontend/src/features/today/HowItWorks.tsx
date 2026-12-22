import { FitTape } from "@/components/ui/FitTape";
import { fitLabel, fitLevel } from "@/components/ui/fit";
import { cn } from "@/lib/cn";
import { JOB_SITES } from "@/lib/jobSites";
import { HomeSection } from "./HomeSection";

const STEPS = [
  {
    title: "Find",
    body: `Every morning Tailr searches ${JOB_SITES} for the jobs you want.`,
  },
  {
    title: "Match",
    body: "Each job gets a % match: how well it suits your CV and what you're looking for.",
  },
  {
    title: "Prepare",
    body: "For a job you like, Tailr writes a CV and cover letter from your real experience.",
  },
  {
    title: "Track",
    body: "Keep every application in one place, with a reminder to follow up.",
  },
];

// Illustrative roles and employers only, across kinds of work.
const EXAMPLE_JOBS = [
  {
    title: "Marketing Executive",
    company: "Selat Pay, Kuala Lumpur",
    score: 92,
  },
  { title: "Staff Nurse", company: "Rimba Health, Penang", score: 86 },
  { title: "Data Analyst", company: "Hijau Energy, Cyberjaya", score: 71 },
];

/** Four steps, one line each, on a teal ticket: what Tailr does for you. */
export function HowItWorks({ className }: { className?: string }) {
  return (
    <aside
      aria-labelledby="how-heading"
      className={cn("panel-teal px-[22px] pb-3 pt-5", className)}
    >
      <h2
        id="how-heading"
        className="mb-1.5 font-display text-[1.6875rem] font-[750] leading-none [font-stretch:75%]"
      >
        How Tailr works
      </h2>
      <dl>
        {STEPS.map((step) => (
          <div
            key={step.title}
            className="rule-dots grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 py-2.5 last:bg-none"
          >
            <dt className="type-tab pt-0.5">{step.title}</dt>
            <dd className="text-[0.9375rem] leading-snug text-ink-2">
              {step.body}
            </dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

/** What the Jobs page will look like, clearly marked as an example. */
export function ExampleJobs({ className }: { className?: string }) {
  return (
    <HomeSection
      id="example-heading"
      title="Your Jobs page will look like this"
      className={className}
    >
      <p className="mt-1 flex flex-wrap items-center gap-2 text-[0.90625rem] text-ink-2">
        <span className="tag-outline">Example</span>
        Yours will show real jobs, matched to your own CV.
      </p>
      <ul>
        {EXAMPLE_JOBS.map((job) => (
          <li key={job.title} className="rule-dots pb-[18px] pt-4">
            <p className="text-[1.0625rem] font-semibold leading-[1.3]">
              {job.title}
            </p>
            <p className="text-[0.875rem] text-ink-3">{job.company}</p>
            <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-2.5 gap-y-2">
              <span
                aria-hidden
                className="pb-0.5 text-[0.84375rem] font-semibold text-ink-2"
              >
                {fitLabel[fitLevel(job.score)]}
              </span>
              <span
                aria-hidden
                className="type-figure text-[2.25rem] leading-[0.78]"
              >
                {job.score}
                <small className="ml-px text-[0.55em]">%</small>
              </span>
              <FitTape score={job.score} size="row" className="col-span-full" />
            </div>
          </li>
        ))}
      </ul>
    </HomeSection>
  );
}
