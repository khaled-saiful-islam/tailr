import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { HomeSection } from "./HomeSection";
import { RubberStamp, StampRow } from "./RubberStamp";

const ACTION = "min-h-[38px] px-[15px] text-[0.9375rem]";

function CvStep({ primary }: { primary: boolean }) {
  return (
    <StampRow
      stamp={<RubberStamp small="Step" bold="CV" pink={primary} />}
      title="Check what Tailr read from your CV"
      action={
        <Button
          asChild
          size="sm"
          variant={primary ? "primary" : "secondary"}
          className={ACTION}
        >
          <Link to="/profile">Open my profile</Link>
        </Button>
      }
    >
      Every line Tailr writes for you comes from your profile, so a minute here
      pays off in every application.
    </StampRow>
  );
}

function SearchStep({
  primary,
  summary,
}: {
  primary: boolean;
  summary: string | null;
}) {
  return (
    <StampRow
      stamp={<RubberStamp small="Step" bold="Jobs" pink={primary} />}
      title={
        primary ? "Tell Tailr what job you want" : "Confirm what to search for"
      }
      action={
        <Button
          asChild
          size="sm"
          variant={primary ? "primary" : "secondary"}
          className={ACTION}
        >
          <Link to="/preferences">
            {primary ? "Set up your search" : "Search settings"}
          </Link>
        </Button>
      }
    >
      {summary ??
        "The roles, places and pay you're after. Tailr only looks for jobs like these."}
    </StampRow>
  );
}

/**
 * Before the first search: the two things worth doing while Tailr waits for the morning.
 * Without search settings, setting them up is the one next thing.
 */
export function FirstSteps({
  title,
  radarReady,
  summary,
  className,
}: {
  title: string;
  radarReady: boolean;
  summary: string | null;
  className?: string;
}) {
  return (
    <HomeSection id="first-steps" title={title} count={2} className={className}>
      <ol>
        {radarReady ? (
          <>
            <CvStep primary />
            <SearchStep primary={false} summary={summary} />
          </>
        ) : (
          <>
            <SearchStep primary summary={null} />
            <CvStep primary={false} />
          </>
        )}
      </ol>
    </HomeSection>
  );
}
