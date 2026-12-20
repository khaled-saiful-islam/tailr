import {
  BriefcaseBusiness,
  FolderOpen,
  House,
  Newspaper,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";

/**
 * Old area names, kept for pages that still tint a part of themselves by area. Areas
 * no longer own hues: each name resolves to one of the two riso inks (see inks.css).
 */
export type AreaHue = "home" | "jobs" | "apps" | "learn" | "profile" | "saved";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  hue: AreaHue;
  /** Other places that belong under this item (a prepared application is part of Jobs). */
  also?: string[];
}

/**
 * Main navigation: five areas. Search settings (job preferences) live under Jobs, so the
 * menu stays short; they're reached from the Jobs page and the account menu.
 */
export const navItems: NavItem[] = [
  { to: "/", label: "Home", icon: House, hue: "home" },
  {
    to: "/jobs",
    label: "Jobs",
    icon: BriefcaseBusiness,
    hue: "jobs",
    also: ["/apply", "/preferences"],
  },
  {
    to: "/applications",
    label: "Applications",
    icon: FolderOpen,
    hue: "apps",
  },
  { to: "/daily-read", label: "Daily Read", icon: Newspaper, hue: "learn" },
  { to: "/profile", label: "Profile", icon: UserRound, hue: "profile" },
];

const under = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

/** Whether the menu should show this item as the page you're on. */
export function isNavActive(item: NavItem, pathname: string): boolean {
  if (item.to === "/") return pathname === "/";
  return [item.to, ...(item.also ?? [])].some((base) => under(pathname, base));
}

/** A label's colours for an old area name, as CSS variables its children can use. */
export function tabVars(hue: AreaHue): CSSProperties {
  return {
    "--tab": `var(--hue-${hue})`,
    "--tab-ink": `var(--hue-${hue}-ink)`,
  } as CSSProperties;
}
