import type { ReactNode } from "react";
import { ProfileTabs } from "./ProfileTabs";

/** The divider tabs, then the page's title, one line saying what it's for, and its actions. */
export function ProfileHeader({
  title,
  lede,
  actions,
}: {
  title: string;
  lede: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <>
      <ProfileTabs />
      <header className="mt-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="min-w-[min(100%,20rem)] flex-1">
          <h1 className="type-title">{title}</h1>
          <p className="mt-3 max-w-[40rem] text-[1.0625rem] leading-relaxed text-ink-2">
            {lede}
          </p>
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {actions}
          </div>
        ) : null}
      </header>
    </>
  );
}
