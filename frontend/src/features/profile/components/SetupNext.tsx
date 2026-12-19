import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { useMe } from "@/features/auth/api";

/**
 * While a new account is setting up, the profile says when step 1 is done and what comes
 * next, so someone who typed their details in (no CV) isn't left wondering what to do.
 * Printed on a pink panel with the step pressed on as a rubber stamp.
 */
export function SetupNext() {
  const { data: user } = useMe();
  if (user?.onboarding_step !== "radar") return null;
  return (
    <div
      role="status"
      className="panel-pink mt-8 flex flex-wrap items-center gap-x-6 gap-y-4 px-5 py-4 sm:px-6"
    >
      <span aria-hidden className="rubber-stamp">
        <small>Step</small>
        <b>2 of 3</b>
      </span>
      <p className="min-w-[min(100%,16rem)] flex-1 text-[1.0625rem]">
        <span className="sr-only">Step 2 of 3. </span>
        Your profile is in. Next, tell Tailr what job you want.
      </p>
      <Button asChild>
        <Link to="/preferences">Set up your search</Link>
      </Button>
    </div>
  );
}
