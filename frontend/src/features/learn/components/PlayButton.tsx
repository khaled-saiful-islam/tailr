import { Play, Square } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";
import { canPlay, play, stop, useAudio } from "../audio";

/**
 * "Listen": Tailr reads it aloud in a natural voice. A teal disc carries ▶, a spinner while
 * the voice is being made, and ■ to stop. Leaving the page stops it.
 */
export function PlayButton({
  id,
  src,
  title,
  what,
  duration,
  size = "md",
  className,
}: {
  id: string;
  /** Where the MP3 comes from. */
  src: string;
  /** Shown in the phone's media controls. */
  title: string;
  /** What is read, for the button's name: "the summary", "this explainer". */
  what: string;
  /** About how long it lasts: "0:20". */
  duration?: string;
  size?: "md" | "lg";
  className?: string;
}) {
  const state = useAudio(id);
  useEffect(() => () => stop(id), [id]);
  if (!canPlay()) return null;

  const busy = state !== "idle";
  const word =
    state === "loading"
      ? "Getting the voice"
      : state === "playing"
        ? "Stop"
        : "Listen";
  // The name always starts with the visible word, for voice control.
  const rest =
    state === "loading"
      ? ` for ${what}. Press to stop.`
      : state === "playing"
        ? ` reading ${what}`
        : ` to ${what}`;
  return (
    <button
      type="button"
      onClick={() =>
        busy
          ? stop(id)
          : play(id, src, {
              title,
              onError: (message) => toast.error(message),
            })
      }
      className={cn(
        "press group/play inline-flex shrink-0 items-center gap-2.5 rounded-control pr-3 font-semibold transition-colors hover:bg-surface-2",
        size === "lg" ? "text-[1rem]" : "text-[0.875rem]",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid shrink-0 place-items-center rounded-full transition-colors",
          size === "lg" ? "size-11" : "size-9",
          busy
            ? "bg-ink text-canvas"
            : "bg-hue-learn text-hue-learn-ink group-hover/play:bg-hue-learn-text group-hover/play:text-canvas",
        )}
      >
        {state === "loading" ? (
          <Spinner className="size-4" />
        ) : state === "playing" ? (
          <Square className="size-3.5 fill-current" />
        ) : (
          <Play
            className={cn(
              "translate-x-px fill-current",
              size === "lg" ? "size-5" : "size-4",
            )}
          />
        )}
      </span>
      <span className="text-ink">
        {word}
        <span className="sr-only">{rest}</span>
      </span>
      {duration && state === "idle" && (
        <span
          aria-hidden
          className="type-figure -ml-1 text-[0.8125rem] text-ink-3"
        >
          {duration}
        </span>
      )}
    </button>
  );
}
