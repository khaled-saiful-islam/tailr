import type { ReactNode } from "react";
import { PageHero } from "./PageHero";
import { ProfileTabs } from "./ProfileTabs";

/**
 * The tabs, then the page's front: an optional figure, the title, one line saying what
 * it's for, its actions, and an optional ticket at the side.
 */
export function ProfileHeader({
  title,
  lede,
  actions,
  figure,
  aside,
  children,
}: {
  title: string;
  lede: ReactNode;
  actions?: ReactNode;
  figure?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      <ProfileTabs />
      <PageHero
        className="mt-7 lg:mt-9"
        figure={figure}
        title={title}
        lede={lede}
        actions={actions}
        aside={aside}
      >
        {children}
      </PageHero>
    </>
  );
}
