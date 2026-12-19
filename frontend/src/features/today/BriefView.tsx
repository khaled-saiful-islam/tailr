import { NewMatches } from "./BestMatches";
import { FirstSteps } from "./FirstSteps";
import { HeadlineText, HomeHero } from "./HomeHero";
import { NeedsYou } from "./NeedsYou";
import { NewInLearn } from "./NewInLearn";
import { Pipeline } from "./Pipeline";
import { SearchTicket, TicketPlaceholder } from "./SearchTicket";
import { homeHeadline, homeLede } from "./status";
import { useHome, type HomeData } from "./useHome";

/*
 * Where each section prints. Phones and tablets: one column (needs, applications, matches, Learn).
 * From 1024px: needs beside applications, then matches and Learn full width. From 1280px:
 * three ruled columns, with Learn running down the right beside needs and matches.
 */
const AREA = {
  needs: "xl:col-start-1 xl:row-start-1",
  pipe: "xl:col-start-2 xl:row-start-1",
  matches: "lg:col-span-2 xl:col-start-1 xl:row-start-2",
  learn:
    "lg:col-span-2 xl:col-span-1 xl:col-start-3 xl:row-span-2 xl:row-start-1",
};

function Bar({ className }: { className: string }) {
  return (
    <span
      className={`block max-w-full rounded-[2px] bg-surface-2 ${className}`}
    />
  );
}

/** The headline, the line under it, and the ticket: each says only what it knows so far. */
function Hero({ home }: { home: HomeData }) {
  const { today, board, facts } = home;
  const pending = today.isPending || board.isPending;
  const lost = today.isError && facts.needs.length === 0;
  const title = pending ? (
    <Bar className="h-[0.9em] w-[9em]" />
  ) : lost ? (
    "Tailr couldn't load your day."
  ) : (
    <HeadlineText headline={homeHeadline(facts)} />
  );
  const lede = pending ? (
    <Bar className="h-[1em] w-[24em]" />
  ) : lost ? (
    "Check your connection, then try again. Anything that did load is below."
  ) : (
    homeLede(facts)
  );
  const ticket =
    today.isPending || today.isError ? (
      <TicketPlaceholder
        failed={today.isError}
        onRetry={() => void today.refetch()}
      />
    ) : (
      <SearchTicket
        ticket={home.ticket}
        next={home.next}
        brief={facts.brief}
        canSearch={facts.radarReady}
      />
    );
  return <HomeHero busy={pending} title={title} lede={lede} ticket={ticket} />;
}

function Dashboard({ home }: { home: HomeData }) {
  const { today, board, jobs, facts, items } = home;
  const beforeFirstSearch =
    today.isSuccess && (!facts.brief || !facts.radarReady);
  const retryBoard = () => void board.refetch();
  return (
    <div className="page-wrap grid grid-cols-1 gap-y-10 pb-[72px] md:gap-y-11 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-x-11 xl:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,3fr)]">
      {beforeFirstSearch && facts.needs.length === 0 ? (
        <FirstSteps
          title={home.stepsTitle}
          radarReady={facts.radarReady}
          summary={home.summary}
          className={AREA.needs}
        />
      ) : (
        <NeedsYou
          needs={facts.needs}
          items={items}
          best={facts.best}
          pending={board.isPending}
          failed={board.isError}
          onRetry={retryBoard}
          className={AREA.needs}
        />
      )}
      <Pipeline
        items={items}
        pending={board.isPending}
        failed={board.isError}
        onRetry={retryBoard}
        className={AREA.pipe}
      />
      <NewMatches
        jobs={home.open}
        pending={jobs.isPending}
        failed={jobs.isError}
        onRetry={() => void jobs.refetch()}
        emptyTitle={home.matchesTitle}
        minFit={home.minFit}
        className={AREA.matches}
      />
      <NewInLearn
        firstDay={beforeFirstSearch && items.length === 0}
        className={AREA.learn}
      />
    </div>
  );
}

/**
 * Home once you're set up, as one printed sheet: the date and the one fact that matters
 * today, this week and the job search beside it, then what needs you, your applications,
 * the best open jobs and today's Learn, all at a glance.
 */
export function BriefView() {
  const home = useHome();
  return (
    <>
      <Hero home={home} />
      <Dashboard home={home} />
    </>
  );
}
