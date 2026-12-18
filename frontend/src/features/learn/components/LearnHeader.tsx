import { ChevronDown, RefreshCw, SlidersHorizontal } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { longDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Edition } from "../types";
import { editionDate, headline, ledeLine } from "../words";

/**
 * Learn's header, the way Home has it: one fact as the title, one line under it with the
 * date, who it's picked for and when the next edition comes; then one button to check for
 * new posts now, and the quiet way to change what you see.
 */
export function LearnHeader({
  edition,
  failed,
  settingsOpen,
  onToggleSettings,
  settingsId,
  checking,
  onCheck,
}: {
  edition: Edition | undefined;
  failed: boolean;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  settingsId: string;
  /** "Check for new posts" is running. */
  checking: boolean;
  onCheck: () => void;
}) {
  const title = edition
    ? headline(edition)
    : failed
      ? "Today's edition didn't load."
      : "\u00a0";
  const date = edition ? editionDate(edition) : longDate(new Date());
  const lede = edition ? ledeLine(edition) : "";
  const setup = edition?.state === "needs_setup";

  return (
    <header className="max-w-[52rem]">
      <h1 className="type-title" aria-live="polite">
        {title}
      </h1>
      <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-2">
        <span className="text-ink">{date}.</span> {lede}
      </p>
      {setup ? (
        <div className="mt-7">
          <Button asChild size="lg">
            <Link to="/">Get started</Link>
          </Button>
        </div>
      ) : edition ? (
        <>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button
              size="lg"
              onClick={onCheck}
              loading={checking}
              disabled={checking || edition.state === "building"}
              icon={<RefreshCw className="size-4" aria-hidden />}
            >
              {checking ? "Checking the sources" : "Check for new posts"}
            </Button>
            <button
              type="button"
              aria-expanded={settingsOpen}
              aria-controls={settingsId}
              onClick={onToggleSettings}
              className="inline-flex items-center gap-2 font-semibold text-primary underline decoration-[1.5px] underline-offset-4 hover:decoration-2 dark:text-ink"
            >
              <SlidersHorizontal className="size-4" aria-hidden />
              Change what you see
              <ChevronDown
                className={cn(
                  "size-4 transition-transform duration-200",
                  settingsOpen && "rotate-180",
                )}
                aria-hidden
              />
            </button>
          </div>
          <p
            role="status"
            className={cn("text-[0.875rem] text-ink-3", checking && "mt-3")}
          >
            {checking
              ? "Tailr is checking every source for new posts. It takes about a minute; keep reading."
              : ""}
          </p>
        </>
      ) : null}
    </header>
  );
}
