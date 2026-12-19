import { Play, Square } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";
import { canPlay, play, stop, useAudio } from "../audio";

/**
 * "Listen": Tailr reads it aloud in a natural voice. In a post's row it's a quiet action
 * (a teal play sign, the word, how long it lasts); on an explainer it's a teal-deep disc
 * up front. A spinner shows while the voice is made, and a square stops it. Leaving the
 * page stops it.
 */
export function PlayButton({
  id,
  src,
  title,
  what,
  duration,
  size = "md",
  onPlay,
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
  /** md: a row action. lg: the disc at the head of an explainer. */
  size?: "md" | "lg";
  /** Called when listening starts (not when it stops). */
  onPlay?: () => void;
  className?: string;
}) {
  const state = useAudio(id);
  useEffect(() => () => stop(id), [id]);
  if (!canPlay()) return null;

  const busy = state !== "idle";
  const large = size === "lg";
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
  const sign =
    state === "loading" ? (
      <Spinner className="size-4" />
    ) : state === "playing" ? (
      <Square className="size-3.5 fill-current" />
    ) : (
      <Play
        className={cn("translate-x-px", large && "size-5 fill-current")}
        strokeWidth={2}
      />
    );

  return (
    <button
      type="button"
      onClick={() => {
        if (busy) return stop(id);
        play(id, src, { title, onError: (message) => toast.error(message) });
        onPlay?.();
      }}
      className={cn(
        "press group/play inline-flex min-h-11 shrink-0 items-center rounded-[2px] font-semibold text-ink",
        large
          ? "gap-3 pr-2 text-[1.0625rem]"
          : "gap-[0.4375rem] px-0.5 text-[0.90625rem] decoration-pink decoration-2 underline-offset-[0.3em] hover:underline",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid shrink-0 place-items-center",
          large
            ? "relative isolate size-12 rounded-full text-on-deep before:absolute before:inset-0 before:-z-10 before:rounded-full before:bg-teal-deep before:[filter:url(#speckle)] before:transition-colors group-hover/play:before:bg-over"
            : "size-5 text-teal-deep [&>svg]:size-[1.1875rem]",
          large && busy && "before:bg-over",
        )}
      >
        {sign}
      </span>
      <span>
        {word}
        <span className="sr-only">{rest}</span>
      </span>
      {duration && state === "idle" && (
        <span
          aria-hidden
          className={cn(
            "font-semibold tabular-nums text-ink-3",
            large ? "text-[0.9375rem]" : "text-[0.8125rem]",
          )}
        >
          {duration}
        </span>
      )}
    </button>
  );
}
