import { Spinner } from "@/components/ui/Spinner";
import { MoreOptions } from "@/features/profile/components/MoreOptions";
import { PROFILE_PAGE } from "@/features/profile/layout";
import { useMe } from "@/features/auth/api";
import { PreferencesPanel, YouPanel } from "./components/AccountPanels";
import { DataPanel } from "./components/DataPanel";
import { DevicesPanel, SecurityPanel } from "./components/SecurityPanel";
import { UsagePanel } from "./components/UsagePanel";

/**
 * Your account: name, preferences and security up front; AI use and your data (download
 * or delete) under More options, since most visits never need them.
 */
export function SettingsPage() {
  const { data: user, isPending } = useMe();

  return (
    <div className={PROFILE_PAGE}>
      <header className="max-w-[48rem]">
        <h1 className="type-title">Account settings</h1>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-2">
          Your name, how Tailr reaches you, and your password. Changes save as
          you make them.
        </p>
      </header>

      {isPending || !user ? (
        <div className="grid min-h-[40vh] place-items-center">
          <Spinner className="size-7 text-ink-3" />
        </div>
      ) : (
        <div className="mt-10 flex max-w-[48rem] flex-col gap-14 lg:mt-14">
          {user.is_demo && (
            <p
              role="note"
              className="border-y border-line py-4 text-[0.9375rem]"
            >
              <span className="font-semibold">
                This is a shared demo account.
              </span>{" "}
              Look around freely. Changing its password, signing others out and
              deleting it are switched off, so the next person finds it as you
              did.
            </p>
          )}
          <YouPanel user={user} />
          <PreferencesPanel user={user} />
          <SecurityPanel />
          <MoreOptions hint="Where you're signed in, AI use, download your data, delete your account">
            <DevicesPanel />
            <UsagePanel />
            <DataPanel />
          </MoreOptions>
        </div>
      )}
    </div>
  );
}
