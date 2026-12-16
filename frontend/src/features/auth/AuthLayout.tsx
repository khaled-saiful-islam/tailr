import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/cn";
import { BigTape, Poster, Slips, StampInk } from "./AuthCanvas";

interface AuthLayoutProps {
  title: string;
  intro: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}

const TABS = [
  { to: "/sign-in", label: "Sign in" },
  { to: "/sign-up", label: "Create account" },
] as const;

/** Folder tabs on the sheet's top edge: the open one is part of the paper. */
function SheetTabs() {
  const { pathname } = useLocation();
  return (
    <nav
      aria-label="Your account"
      className="absolute bottom-full left-0 flex items-end gap-1"
    >
      {TABS.map((tab) => {
        const on = pathname.startsWith(tab.to);
        return (
          <Link
            key={tab.to}
            to={tab.to}
            aria-current={on ? "page" : undefined}
            className={cn(
              "type-tab flex items-center rounded-t-[10px] px-5 text-[0.8125rem] transition-colors",
              on
                ? "h-11 bg-surface text-ink"
                : "h-9 bg-rail-2 text-rail-ink-2 hover:text-rail-ink",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Sign-in and sign-up as a folder cover: the whole page is pressboard, Tailr's promise
 * set at poster scale, and the form on a sheet of bond paper tucked into the folder, its
 * tabs switching between signing in and creating an account. A tape runs across the foot.
 * On phones the poster shortens and the sheet follows it.
 */
export function AuthLayout({
  title,
  intro,
  children,
  footer,
}: AuthLayoutProps) {
  const { pathname } = useLocation();
  const firstTab = !pathname.startsWith("/sign-up");
  return (
    <div className="relative min-h-dvh overflow-hidden bg-rail">
      <StampInk />
      <div className="on-rail mx-auto w-full max-w-[76rem] px-5 pt-6 sm:px-10 lg:pt-8 xl:px-16">
        <Link
          to="/"
          className="block w-fit rounded-control"
          aria-label="Tailr home"
        >
          <Logo />
        </Link>
      </div>

      <div className="mx-auto grid w-full max-w-[76rem] items-start lg:items-center gap-x-16 gap-y-14 px-5 pb-12 pt-10 sm:px-10 lg:grid-cols-[minmax(0,1fr)_27rem] lg:pb-32 lg:pt-8 xl:px-16">
        <Poster />

        <main className="relative mt-11 w-full max-w-[27rem]">
          <Slips />
          <SheetTabs />
          <div
            className={cn(
              "relative rounded-[14px] bg-surface px-6 pb-7 pt-8 text-ink shadow-sheet sm:px-8",
              firstTab && "rounded-tl-none",
            )}
          >
            <h1 className="type-title text-[2rem]">{title}</h1>
            <div className="mt-3 text-[1rem] text-ink-2">{intro}</div>
            <div className="mt-7">{children}</div>
            <div className="mt-7 border-t border-line pt-4 text-[0.9375rem] text-ink-2">
              {footer}
            </div>
          </div>
          <p className="mt-5 text-[0.8125rem] leading-relaxed text-rail-ink-2">
            Your CV stays private. You choose which jobs to apply to, and you
            apply yourself.
          </p>
        </main>
      </div>

      <BigTape />
    </div>
  );
}
