import { Spinner } from "@/components/ui/Spinner";
import { MoreOptions } from "@/features/profile/components/MoreOptions";
import { PageHero, Ticket } from "@/features/profile/components/PageHero";
import { PROFILE_PAGE } from "@/features/profile/layout";
import { useMe } from "@/features/auth/api";
import { PreferencesPanel, YouPanel } from "./components/AccountPanels";
import { DataPanel } from "./components/DataPanel";
import { DevicesPanel, SecurityPanel } from "./components/SecurityPanel";
import { UsagePanel } from "./components/UsagePanel";

/**
 * Your account: name, preferences and security up front, side by side on a wide
 * screen; AI use and your data (download or delete) under More options, since most
 * visits never need them.
 */
export function SettingsPage() {
  const { data: user, isPending } = useMe();

  return (
    <div className={PROFILE_PAGE}>
      <PageHero
        title="Account settings"
        lede="Your name, how Tailr reaches you, and your password. Changes save as you make them."
        aside={
          user?.is_demo ? (
            <div role="note">
              <Ticket title="A shared demo account">
                <p>
                  Look around freely. Changing its password, signing others out
                  and deleting it are switched off, so the next person finds it
                  as you did.
                </p>
              </Ticket>
            </div>
          ) : undefined
        }
      />

      {isPending || !user ? (
        <div className="grid min-h-[40vh] place-items-center">
          <Spinner className="size-7 text-ink-3" />
        </div>
      ) : (
        <div className="mt-12 grid gap-x-14 gap-y-14 lg:mt-14 lg:grid-cols-2 xl:gap-x-20">
          <YouPanel user={user} className="lg:col-start-1 lg:row-start-1" />
          <PreferencesPanel
            user={user}
            className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
          />
          <SecurityPanel className="lg:col-start-1 lg:row-start-2" />
          <MoreOptions
            className="lg:col-span-2"
            hint="Where you're signed in, AI use, download your data, delete your account"
          >
            <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2 xl:gap-x-20">
              <DevicesPanel />
              <UsagePanel />
              <DataPanel className="lg:col-span-2" />
            </div>
          </MoreOptions>
        </div>
      )}
    </div>
  );
}
