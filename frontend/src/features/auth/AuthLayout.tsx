import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/cn";
import { BigTape, Poster, SheetDecor } from "./AuthCanvas";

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

/** Sign in or create an account: the open one sits on the pink block. */
function SheetTabs() {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Your account" className="-ml-3.5 mb-5">
      <ul className="flex flex-wrap gap-1">
        {TABS.map((tab) => {
          const on = pathname.startsWith(tab.to);
          return (
            <li key={tab.to}>
              <Link
                to={tab.to}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "relative isolate inline-flex min-h-11 items-center rounded-[3px] px-3.5 py-2.5 text-[0.9375rem] font-semibold no-underline transition-colors",
                  on
                    ? "pink-block"
                    : "text-ink-2 hover:text-ink hover:before:absolute hover:before:inset-1.5 hover:before:-z-10 hover:before:rounded-[2px] hover:before:bg-teal-tint",
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Sign-in and sign-up as the cover of the morning's print run: the misregistered
 * masthead over a double teal rule, Tailr's promise set at poster scale, and the form on
 * a fresh sheet laid over a pink proof. A desk-scale tape runs across the foot.
 * On phones the poster shortens and the sheet follows it.
 */
export function AuthLayout({
  title,
  intro,
  children,
  footer,
}: AuthLayoutProps) {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <header>
        <div className="page-wrap flex h-[3.75rem] items-center lg:h-[4.5rem]">
          <Link
            to="/"
            className="-ml-0.5 rounded-[3px] pb-1 no-underline"
            aria-label="Tailr home"
          >
            <Logo className="text-[2rem] lg:text-[2.375rem]" />
          </Link>
        </div>
        <div aria-hidden className="rule-double" />
      </header>

      <div className="page-wrap grid items-start gap-x-16 gap-y-12 pb-14 pt-10 lg:grid-cols-[minmax(0,1fr)_27rem] lg:items-center lg:pb-36 lg:pt-16">
        <Poster />

        <main className="w-full max-w-[27rem]">
          <div className="relative">
            <SheetDecor />
            <div className="relative rounded-sheet border-[1.5px] border-ink bg-surface px-6 pb-7 pt-4 sm:px-8">
              <SheetTabs />
              <div className="rule-top">
                <h1 className="pt-1 font-display text-[2.25rem] font-[800] leading-[0.95] tracking-[-0.01em] [font-stretch:75%]">
                  {title}
                </h1>
              </div>
              <div className="mt-3 text-base text-ink-2">{intro}</div>
              <div className="mt-7">{children}</div>
              <div className="rule-dots-top mt-7 pt-4 text-[0.9375rem] text-ink-2">
                {footer}
              </div>
            </div>
          </div>
          <p className="relative mt-6 lg:mt-10 text-[0.875rem] leading-relaxed text-ink-2">
            Your CV stays private. You choose which jobs to apply to, and you
            apply yourself.
          </p>
        </main>
      </div>

      <BigTape />
    </div>
  );
}
