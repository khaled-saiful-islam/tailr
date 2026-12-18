import {
  BriefcaseBusiness,
  FolderOpen,
  GraduationCap,
  ShieldCheck,
  House,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";

/** Each area owns one index-tab hue (see --hue-* in index.css). */
export type AreaHue = "home" | "jobs" | "apps" | "learn" | "profile" | "saved";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  hue: AreaHue;
  /** Only administrators see it, and only in the side rail (phones: the account menu). */
  adminOnly?: boolean;
  /** A shorter label for the phone tab bar. */
  short?: string;
  /** Other places that belong under this item (a prepared application is part of Jobs). */
  also?: string[];
}

/**
 * Main navigation: five areas. Search settings (job preferences) live under Jobs, so the
 * menu stays short; they're reached from the Jobs page and the foot of the menu.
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
  { to: "/learn", label: "Learn", icon: GraduationCap, hue: "learn" },
  { to: "/profile", label: "Profile", icon: UserRound, hue: "profile" },
  {
    to: "/admin",
    label: "Admin",
    icon: ShieldCheck,
    hue: "saved",
    adminOnly: true,
  },
];

const under = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

/** Whether the menu should show this item as the page you're on. */
export function isNavActive(item: NavItem, pathname: string): boolean {
  if (item.to === "/") return pathname === "/";
  return [item.to, ...(item.also ?? [])].some((base) => under(pathname, base));
}

/** The area a page belongs to, for its hue band; account settings have none. */
export function areaOf(pathname: string): NavItem | undefined {
  return navItems.find((item) => isNavActive(item, pathname));
}

/** The index-tab colours for an area, as CSS variables its children can use. */
export function tabVars(hue: AreaHue): CSSProperties {
  return {
    "--tab": `var(--hue-${hue})`,
    "--tab-ink": `var(--hue-${hue}-ink)`,
  } as CSSProperties;
}
