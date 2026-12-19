import type { ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useMe } from "@/features/auth/api";
import { HeroFigure, PageHero } from "@/features/profile/components/PageHero";
import { Section } from "@/features/profile/components/Section";
import { PROFILE_PAGE } from "@/features/profile/layout";
import { cn } from "@/lib/cn";
import { useOverview, type Overview } from "./api";
import { Purposes } from "./components/Purposes";
import { Sources } from "./components/Sources";
import { UsageChart } from "./components/UsageChart";
import { UserSheet } from "./components/UserSheet";
import { UsersPanel } from "./components/UsersPanel";
import { compact, exact } from "./format";

/** The figures under the title, on a dotted rule: each a display number with its note. */
function Figures({ overview }: { overview: Overview }) {
  const figures: {
    label: string;
    value: string;
    note: string;
    warn?: boolean;
  }[] = [
    {
      label: "Disabled",
      value: exact(overview.disabled),
      note: overview.disabled ? "Can't sign in" : "Everyone can sign in",
    },
    {
      label: "AI tokens, 24 hours",
      value: compact(overview.tokens_24h),
      note: `${exact(overview.calls_24h)} calls, ${exact(overview.errors_24h)} failed`,
      warn: overview.errors_24h > 0,
    },
    {
      label: "Default daily allowance",
      value: overview.default_budget
        ? compact(overview.default_budget)
        : "None",
      note: "Tokens per person a day, unless set",
    },
  ];
  return (
    <dl className="rule-dots-top mt-6 grid gap-x-8 gap-y-4 pt-4 sm:grid-cols-3">
      {figures.map((figure) => (
        <div key={figure.label} className="flex flex-col">
          <dt className="order-2 text-[0.875rem] font-semibold">
            {figure.label}
          </dt>
          <dd className="type-figure order-1 text-[2.25rem] leading-none">
            {figure.value}
          </dd>
          <dd
            className={cn(
              "order-3 mt-0.5 text-[0.8125rem]",
              figure.warn ? "font-semibold text-pink-deep" : "text-ink-2",
            )}
          >
            {figure.note}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function NotForYou() {
  return (
    <div className="page-wrap py-16 sm:py-24">
      <div className="mx-auto flex max-w-[34rem] flex-col items-start gap-5 sm:flex-row sm:gap-8">
        <p aria-hidden className="rubber-stamp shrink-0">
          <small>For</small>
          <b>Admins</b>
        </p>
        <div>
          <h1 className="type-heading">This page is for administrators</h1>
          <p className="mt-2 text-ink-2">
            It's where admins look after accounts and AI use. Everything you
            need is on your own pages.
          </p>
          <Button asChild variant="secondary" className="mt-6">
            <Link to="/">Back to today</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function Loading({ className }: { className?: string }) {
  return (
    <div className={cn("grid place-items-center", className)}>
      <Spinner className="size-6 text-ink-3" />
    </div>
  );
}

/** People, their AI use, and whether the job sites are answering. */
export function AdminPage() {
  const me = useMe();
  const isAdmin = me.data?.role === "admin";
  const overview = useOverview(isAdmin);
  const [params, setParams] = useSearchParams();
  const openId = params.get("user");
  const setOpen = (id: string | null) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (id) next.set("user", id);
        else next.delete("user");
        return next;
      },
      { replace: !id },
    );

  if (me.isPending) return <Loading className="min-h-[50vh]" />;
  if (!isAdmin) return <NotForYou />;

  const data = overview.data;
  let body: ReactNode;
  if (overview.isPending) body = <Loading className="min-h-40" />;
  else if (overview.isError)
    body = (
      <p role="alert" className="text-pink-deep">
        {overview.error.message}
      </p>
    );
  else
    body = (
      <div className="flex flex-col gap-14">
        <div className="grid gap-14 lg:grid-cols-2 lg:items-start lg:gap-12 xl:gap-20">
          <Section title="AI use">
            <UsageChart
              days={overview.data.days}
              caption="Tokens a day, last 14 days"
            />
            <p className="rule-dots-top mt-5 pt-4 text-[0.875rem] text-ink-2">
              Last 30 days:{" "}
              <span className="type-figure text-[1.0625rem] text-ink">
                {exact(overview.data.tokens_30d)}
              </span>{" "}
              tokens. Each person's own allowance resets on a rolling 24 hours.
            </p>
          </Section>
          <Section title="What the AI did, last 30 days">
            <Purposes items={overview.data.purposes_30d} />
          </Section>
        </div>
        <Section title="Job sites, last 24 hours">
          <Sources sources={overview.data.sources} />
        </Section>
      </div>
    );

  return (
    <div className={PROFILE_PAGE}>
      <PageHero
        figure={
          data ? (
            <HeroFigure
              above="Tailr has"
              value={exact(data.users)}
              below={data.users === 1 ? "person" : "people"}
            />
          ) : undefined
        }
        title="Admin"
        lede="Who uses Tailr, how much AI they use, and whether the job sites are answering. Open a person to change their access."
      >
        {data && (
          <>
            <p className="mt-3 text-[0.9375rem] font-semibold">
              {data.active_7d} active and {data.new_7d} new this week.
            </p>
            <Figures overview={data} />
          </>
        )}
      </PageHero>

      <div className="mt-12 lg:mt-14">{body}</div>

      <Section title="People" className="mt-14">
        <UsersPanel
          defaultBudget={data?.default_budget ?? 0}
          onOpen={setOpen}
        />
      </Section>

      <UserSheet
        id={openId}
        selfId={me.data?.id}
        onClose={() => setOpen(null)}
      />
    </div>
  );
}
