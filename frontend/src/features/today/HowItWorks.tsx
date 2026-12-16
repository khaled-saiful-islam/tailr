import { FitTape } from "@/components/ui/FitTape";

const STEPS = [
  {
    title: "Find",
    body: "Every morning Tailr searches LinkedIn and JobStreet for the jobs you want.",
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

/** Four steps, one line each: what Tailr does for you. */
export function HowItWorks() {
  return (
    <section aria-labelledby="how-heading">
      <h2 id="how-heading" className="type-heading border-b-2 border-ink pb-3">
        How Tailr works
      </h2>
      <dl>
        {STEPS.map((step) => (
          <div
            key={step.title}
            className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-4 border-b border-line py-3.5"
          >
            <dt className="type-tab pt-1 text-[0.8125rem]">{step.title}</dt>
            <dd className="text-[0.9375rem] leading-snug text-ink-2">
              {step.body}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** What the Jobs page will look like, clearly marked as an example. */
export function ExampleJobs() {
  return (
    <section aria-labelledby="example-heading">
      <h2
        id="example-heading"
        className="type-heading flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b-2 border-ink pb-3"
      >
        Your Jobs page will look like this
        <span className="type-tab rounded-[3px] border border-line-strong px-1.5 py-1 text-ink-2">
          Example
        </span>
      </h2>
      <ul>
        {EXAMPLE_JOBS.map((job) => (
          <li
            key={job.title}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-line py-3.5"
          >
            <span className="min-w-0">
              <span className="block font-semibold leading-snug">
                {job.title}
              </span>
              <span className="block text-[0.875rem] text-ink-2">
                {job.company}
              </span>
            </span>
            <span className="type-figure text-right text-[1.375rem] leading-none">
              {job.score}%
            </span>
            <FitTape score={job.score} size="row" className="col-span-2" />
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[0.875rem] text-ink-2">
        Yours will show real jobs, matched to your own CV.
      </p>
    </section>
  );
}
