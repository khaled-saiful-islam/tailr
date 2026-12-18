import { SlidersHorizontal } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/cn";
import { useLiveConnection } from "@/lib/events";
import { useMe } from "@/features/auth/api";
import { useLearnNews } from "@/features/learn/api";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { useSyncAccountTheme } from "@/features/settings/useSyncAccountTheme";
import { useNotificationAlerts } from "@/features/notifications/useNotificationAlerts";
import { TaskTray } from "@/features/tasks/TaskTray";
import { useTaskAlerts } from "@/features/tasks/useTaskAlerts";
import {
  areaOf,
  isNavActive,
  tabVars,
  navItems,
  type AreaHue,
  type NavItem,
} from "../nav";
import { AccountMenu } from "./AccountMenu";

/**
 * A rail item is an index tab: every inactive one shows its colour as a small tab
 * peeking from the rail's edge; the active one becomes the whole tab, in its colour.
 */
/** A count of what's new in an area, on its menu item. */
function NewCount({
  count,
  compact = false,
}: {
  count: number;
  compact?: boolean;
}) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "type-figure grid place-items-center rounded-full bg-[var(--tab)] font-bold leading-none text-[var(--tab-ink)]",
        compact
          ? "absolute -right-1 -top-1 h-4 min-w-4 px-1 text-[0.625rem] ring-2 ring-surface"
          : "relative ml-auto h-5 min-w-5 px-1.5 text-[0.75rem]",
      )}
    >
      {count > 9 ? "9+" : count}
      <span className="sr-only"> new</span>
    </span>
  );
}

function RailLink({
  item,
  active,
  count = 0,
}: {
  item: NavItem;
  active: boolean;
  count?: number;
}) {
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      style={tabVars(item.hue)}
      className={cn(
        "group relative flex h-12 items-center rounded-l-[10px] pl-4 pr-6 text-base transition-colors",
        active ? "font-bold" : "font-medium hover:bg-rail-2",
      )}
    >
      {active ? (
        <span
          aria-hidden
          className="absolute inset-0 rounded-l-[10px] bg-[var(--tab)]"
        />
      ) : (
        <span
          aria-hidden
          className="absolute right-0 top-1/2 h-6 w-1.5 -translate-y-1/2 rounded-l-[3px] bg-[var(--tab)] group-hover:w-2.5"
        />
      )}
      <span
        className={cn(
          "relative",
          active ? "text-[var(--tab-ink)]" : "text-ink",
        )}
      >
        {item.label}
      </span>
      {!active && <NewCount count={count} />}
    </Link>
  );
}

/** Phone tab bar: the active tab rises as a coloured index tab behind its icon; the others peek. */
function TabLink({
  item,
  active,
  count = 0,
}: {
  item: NavItem;
  active: boolean;
  count?: number;
}) {
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      style={tabVars(item.hue)}
      className={cn(
        "press flex min-w-0 flex-1 flex-col items-center gap-1 py-1.5 text-[0.75rem] leading-tight",
        active ? "font-bold text-ink" : "font-medium text-ink-2",
      )}
    >
      <span className="relative grid h-8 w-14 place-items-center">
        {active ? (
          <span
            aria-hidden
            className="absolute inset-0 rounded-t-[10px] rounded-b-[3px] bg-[var(--tab)]"
          />
        ) : (
          // Every area keeps its hue on the phone too: a tab peeking under the icon.
          <span
            aria-hidden
            className="absolute bottom-0 left-1/2 h-1 w-6 -translate-x-1/2 rounded-t-[3px] bg-[var(--tab)]"
          />
        )}
        <item.icon
          className={cn("relative size-5", active && "text-[var(--tab-ink)]")}
          aria-hidden
        />
        {!active && <NewCount count={count} compact />}
      </span>
      <span className="text-center">{item.short ?? item.label}</span>
    </Link>
  );
}

/** A band of the area's colour across the top of the page; it runs in on a change of area. */
function HueBand({ hue }: { hue?: AreaHue }) {
  const reduce = useReducedMotion();
  if (!hue) return <div aria-hidden className="h-2 bg-line" />;
  return (
    <div aria-hidden className="h-2 bg-line">
      <motion.div
        key={hue}
        className="h-full origin-left"
        style={{ background: `var(--hue-${hue})` }}
        initial={reduce ? false : { scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

/**
 * Signed-in frame: a pressboard-blue rail of index tabs on desktop, a tab bar on phones.
 * Pages render into the outlet under their area's colour band and own their headers.
 */
export function AppShell() {
  useLiveConnection();
  useNotificationAlerts();
  useTaskAlerts();
  useSyncAccountTheme();
  const { pathname } = useLocation();
  const { data: me } = useMe();
  const railItems = navItems.filter(
    (item) => !item.adminOnly || me?.role === "admin",
  );
  const tabItems = navItems.filter((item) => !item.adminOnly);
  const area = areaOf(pathname);
  const news = useLearnNews();
  // New Learn posts show on the menu until you open Learn.
  const learnNew = pathname.startsWith("/learn") ? 0 : (news.data?.unseen ?? 0);
  const countFor = (item: NavItem) => (item.hue === "learn" ? learnNew : 0);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      {/* Roughens the edge of date stamps (see .date-stamp) so they read as pressed ink. */}
      <svg aria-hidden width="0" height="0" className="absolute">
        <filter id="stamp-ink">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="2"
            seed="4"
          />
          <feDisplacementMap in="SourceGraphic" scale="2" />
        </filter>
      </svg>
      <aside className="on-rail sticky top-0 hidden h-dvh flex-col bg-rail py-6 pl-5 lg:flex">
        <div className="mb-10 flex items-center justify-between gap-2 pr-4">
          <NavLink
            to="/"
            className="w-fit rounded-control"
            aria-label="Tailr, home"
          >
            <Logo />
          </NavLink>
          <div className="flex items-center">
            <TaskTray side="right" align="start" />
            <NotificationBell side="right" align="start" />
          </div>
        </div>
        <nav aria-label="Main" className="flex flex-col gap-1.5">
          {railItems.map((item) => (
            <RailLink
              key={item.to}
              item={item}
              active={isNavActive(item, pathname)}
              count={countFor(item)}
            />
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-3 pr-4">
          <Link
            to="/preferences"
            className="flex items-center gap-2.5 rounded-control px-2 py-2 text-[0.9375rem] font-medium text-ink-2 transition-colors hover:bg-rail-2 hover:text-ink"
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            Search settings
          </Link>
          <div className="border-t border-line pt-3">
            <AccountMenu />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-line bg-canvas px-4 py-2.5 lg:hidden">
          <NavLink to="/" aria-label="Tailr, home">
            <Logo />
          </NavLink>
          <div className="flex items-center gap-0.5">
            <TaskTray side="bottom" align="end" />
            <NotificationBell side="bottom" align="end" />
            <AccountMenu compact />
          </div>
        </header>
        <HueBand hue={area?.hue} />
        <main className="flex-1 pb-24 lg:pb-0">
          <Outlet />
        </main>
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface px-1 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-1.5 min-[360px]:px-2 lg:hidden"
        >
          {tabItems.map((item) => (
            <TabLink
              key={item.to}
              item={item}
              active={isNavActive(item, pathname)}
              count={countFor(item)}
            />
          ))}
        </nav>
      </div>
    </div>
  );
}
