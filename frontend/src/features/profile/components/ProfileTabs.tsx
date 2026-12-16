import { NavLink } from "react-router";
import { cn } from "@/lib/cn";

const TABS = [
  { to: "/profile", label: "My profile", end: true },
  { to: "/profile/cv", label: "My CV", end: false },
  { to: "/profile/website", label: "My website", end: false },
];

/**
 * Your profile, and the two things made from it: a CV and a personal website. Drawn as
 * divider tabs on the Profile hue: the open one in full colour, the others quiet.
 */
export function ProfileTabs() {
  return (
    <nav
      aria-label="Profile"
      className="flex gap-1 border-b-2 border-hue-profile"
    >
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            cn(
              "inline-flex h-10 flex-1 items-center justify-center rounded-t-[6px] px-4 text-[0.8125rem] font-[750] uppercase tracking-[0.06em] [font-stretch:75%] transition-colors sm:flex-none sm:px-5",
              isActive
                ? "bg-hue-profile text-hue-profile-ink"
                : "bg-surface-2 text-ink-2 hover:bg-surface-3 hover:text-ink",
            )
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
