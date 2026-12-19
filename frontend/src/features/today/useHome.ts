import { useMemo } from "react";
import { useMatches, useToday } from "@/features/brief/api";
import { useRadar } from "@/features/radar/api";
import { useBoard } from "@/features/tracker/api";
import { needsYou } from "@/features/tracker/next";
import { nextUpdateLabel } from "./when";
import {
  firstMatchesTitle,
  firstStepsTitle,
  headlineCountsJobs,
  openJobs,
  scheduleLine,
  searchSummary,
  searchTicket,
  type DayFacts,
} from "./status";

/** "Next search Monday, 7:30 am", the schedule before the first one, or "paused". */
function nextLine(
  facts: DayFacts,
  radar: ReturnType<typeof useRadar>["data"],
): string | null {
  const settings = radar?.exists ? radar.settings : null;
  if (!facts.radarReady) return null;
  if (settings?.paused || (!facts.brief && settings))
    return scheduleLine(settings);
  const next = nextUpdateLabel(facts.nextAt);
  return next ? `Next search ${next}` : null;
}

/** Everything Home reads, and the plain words it makes of it. */
export function useHome() {
  const today = useToday();
  const board = useBoard();
  const jobs = useMatches("all");
  const radar = useRadar();

  const items = useMemo(() => board.data?.items ?? [], [board.data]);
  const needs = useMemo(() => needsYou(items), [items]);
  const open = useMemo(() => {
    const tracked = new Set(
      items.flatMap((app) => (app.match_id ? [app.match_id] : [])),
    );
    return openJobs(jobs.data?.items ?? [], tracked);
  }, [jobs.data, items]);
  const brief = today.data?.brief ?? null;
  const settings = radar.data?.exists ? radar.data.settings : null;

  const facts: DayFacts = {
    needs,
    brief,
    radarReady: today.data?.radar_ready ?? true,
    nextAt: today.data?.next_brief_at ?? null,
    best: open[0] ?? null,
  };
  const ticket = searchTicket(brief, {
    minFit: settings?.min_fit ?? null,
    countInHeadline: headlineCountsJobs(facts),
    radarReady: facts.radarReady,
  });

  return {
    today,
    board,
    jobs,
    items,
    open,
    facts,
    ticket,
    next: nextLine(facts, radar.data),
    minFit: settings?.min_fit ?? null,
    summary: settings ? searchSummary(settings) : null,
    stepsTitle: firstStepsTitle(facts.nextAt),
    matchesTitle: firstMatchesTitle(Boolean(brief), facts.nextAt),
  };
}

export type HomeData = ReturnType<typeof useHome>;
