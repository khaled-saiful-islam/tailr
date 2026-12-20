import type { CSSProperties } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/cn";
import { useLiveConnection } from "@/lib/events";
import { useLearnNews } from "@/features/learn/api";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { useNotificationAlerts } from "@/features/notifications/useNotificationAlerts";
import { useSyncAccountTheme } from "@/features/settings/useSyncAccountTheme";
import { TaskTray } from "@/features/tasks/TaskTray";
import { useTaskAlerts } from "@/features/tasks/useTaskAlerts";
import { isNavActive, navItems, type NavItem } from "../nav";
import { AccountMenu } from "./AccountMenu";
import { ThemeToggle } from "./ThemeToggle";

const LEARN_COUNT_ID = "nav-learn-count";
const LEARN_TAB_COUNT_ID = "tab-learn-count";

/** On the phone tab bar the pink block sits a little tighter and turns a little more. */
const TAB_BLOCK = {
  "--block-inset": "3px 6px",
  "--block-turn": "-1.5deg",
} as CSSProperties;

/**
 * The unread count on Learn, printed as a small bubble. It sits outside the link's
 * name: screen readers hear "Daily Read", then "9 unread" as its description.
 */
function UnreadCount({
  id,
  count,
  className,
}: {
  id: string;
  count: number;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <>
      <span aria-hidden className={cn("count-dot", className)}>
        {count > 99 ? "99+" : count}
      </span>
      <span id={id} hidden>
        {count} unread
      </span>
    </>
  );
}

/** A top-bar item: the page you're on sits on a hand-cut pink block. */
function TopLink({
  item,
  active,
  count,
}: {
  item: NavItem;
  active: boolean;
  count: number;
}) {
  const counted = count > 0;
  return (
    <li>
      <Link
        to={item.to}
        aria-current={active ? "page" : undefined}
        aria-describedby={counted ? LEARN_COUNT_ID : undefined}
        className={cn(
          "relative isolate inline-flex min-h-11 items-center gap-2 rounded-[3px] px-3.5 py-2.5 text-base font-semibold leading-tight no-underline transition-colors",
          active
            ? "pink-block vt-nav-ink"
            : "text-ink-2 hover:text-ink hover:before:absolute hover:before:inset-1.5 hover:before:-z-10 hover:before:rounded-[2px] hover:before:bg-teal-tint",
        )}
      >
        {item.label}
        {counted && <UnreadCount id={LEARN_COUNT_ID} count={count} />}
      </Link>
    </li>
  );
}

/** Phone tab bar item: icon over label, the current one on the pink block. */
function TabLink({
  item,
  active,
  count,
}: {
  item: NavItem;
  active: boolean;
  count: number;
}) {
  const counted = count > 0;
  return (
    <li className="min-w-0">
      <Link
        to={item.to}
        aria-current={active ? "page" : undefined}
        aria-describedby={counted ? LEARN_TAB_COUNT_ID : undefined}
        style={active ? TAB_BLOCK : undefined}
        className={cn(
          "press relative isolate grid justify-items-center gap-[3px] rounded-[3px] px-0.5 pb-1.5 pt-[7px] text-[clamp(0.6875rem,3.1vw,0.75rem)] font-semibold leading-[1.1] tracking-[-0.01em] no-underline",
          active ? "pink-block vt-tab-ink" : "text-ink-2",
        )}
      >
        <item.icon className="size-5" strokeWidth={1.8} aria-hidden />
        {/* "Applications" is the longest label: it may brush its neighbours, never break. */}
        <span className="whitespace-nowrap text-center [overflow-wrap:normal]">
          {item.label}
        </span>
        {counted && (
          <UnreadCount
            id={LEARN_TAB_COUNT_ID}
            count={count}
            className="absolute right-[calc(50%-1.5rem)] top-0.5 h-[1.125rem] min-w-[1.125rem] px-[5px] text-[0.6875rem]"
          />
        )}
      </Link>
    </li>
  );
}

/**
 * Signed-in frame: a printed masthead (misregistered wordmark, five areas, tools) over a
 * double teal rule, and on phones a tab bar fixed to the foot. Pages own everything
 * under the masthead.
 */
export function AppShell() {
  useLiveConnection();
  useNotificationAlerts();
  useTaskAlerts();
  useSyncAccountTheme();
  const { pathname } = useLocation();
  const news = useLearnNews();
  // New Learn posts show on the menu until you open Learn.
  const learnNew = pathname.startsWith("/daily-read")
    ? 0
    : (news.data?.unseen ?? 0);
  const countFor = (item: NavItem) =>
    item.to === "/daily-read" ? learnNew : 0;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-[3px] bg-ink px-4 py-3 font-semibold text-canvas no-underline focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <header className="vt-masthead relative z-20">
        <div className="page-wrap flex h-[3.75rem] items-center gap-3 lg:h-[4.5rem] lg:gap-10">
          <NavLink
            to="/"
            aria-label="Tailr, home"
            className="-ml-0.5 rounded-[3px] pb-1 no-underline"
          >
            <Logo className="text-[2rem] lg:text-[2.375rem]" />
          </NavLink>
          <nav aria-label="Main" className="hidden lg:block">
            <ul className="flex gap-1.5">
              {navItems.map((item) => (
                <TopLink
                  key={item.to}
                  item={item}
                  active={isNavActive(item, pathname)}
                  count={countFor(item)}
                />
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
            <TaskTray side="bottom" align="end" />
            <NotificationBell side="bottom" align="end" />
            <ThemeToggle />
            <AccountMenu />
          </div>
        </div>
        <div aria-hidden className="rule-double" />
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="vt-page flex-1 pb-24 outline-none lg:pb-0"
      >
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="vt-tab-bar grain fixed inset-x-0 bottom-0 z-30 border-t-[3px] border-teal bg-canvas px-1 pb-[max(env(safe-area-inset-bottom),0.25rem)] pt-1 lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {navItems.map((item) => (
            <TabLink
              key={item.to}
              item={item}
              active={isNavActive(item, pathname)}
              count={countFor(item)}
            />
          ))}
        </ul>
      </nav>
    </div>
  );
}
