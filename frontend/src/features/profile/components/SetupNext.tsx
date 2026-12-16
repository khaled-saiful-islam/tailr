import { Link } from "react-router";
import { tabVars } from "@/app/nav";
import { Button } from "@/components/ui/Button";
import { useMe } from "@/features/auth/api";

/**
 * While a new account is setting up, the profile says when step 1 is done and what comes
 * next, so someone who typed their details in (no CV) isn't left wondering what to do.
 */
export function SetupNext() {
  const { data: user } = useMe();
  if (user?.onboarding_step !== "radar") return null;
  return (
    <div
      role="status"
      style={tabVars("home")}
      className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-y border-line py-4"
    >
      <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[1.0625rem]">
        <span className="index-tab type-tab">Step 2 of 3</span>
        <span>Your profile is in. Next, tell Tailr what job you want.</span>
      </p>
      <Button asChild>
        <Link to="/preferences">Set up your search</Link>
      </Button>
    </div>
  );
}
