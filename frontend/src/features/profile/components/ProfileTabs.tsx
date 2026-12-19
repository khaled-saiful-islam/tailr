import { NavLink } from "react-router";
import { cn } from "@/lib/cn";

const TABS = [
  { to: "/profile", label: "My profile", end: true },
  { to: "/profile/cv", label: "My CV", end: false },
  { to: "/profile/website", label: "My website", end: false },
];

/**
 * Your profile, and the two things made from it: a CV and a personal website. A line of
 * words over a dotted rule; the open one sits on the hand-cut pink block.
 */
export function ProfileTabs() {
  return (
    <nav aria-label="Profile" className="rule-dots pb-1.5">
      <ul className="-ml-3 flex flex-wrap">
        {TABS.map((tab) => (
          <li key={tab.to}>
            <NavLink
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                cn(
                  "inline-flex min-h-11 items-center rounded-control px-3 text-[1rem] font-semibold transition-colors",
                  isActive
                    ? "pink-block [--block-inset:8px_2px_6px_3px] [--block-turn:1deg]"
                    : "text-ink-2 hover:bg-teal-tint hover:text-ink",
                )
              }
            >
              {tab.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
