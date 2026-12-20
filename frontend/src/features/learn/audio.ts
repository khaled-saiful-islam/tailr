/**
 * Listening: Tailr's server reads summaries and explainers aloud in a natural voice and the
 * browser plays the MP3. One thing plays at a time across the app, so every play button
 * follows one shared store.
 */
import { useSyncExternalStore } from "react";

export type AudioState = "idle" | "loading" | "playing";

export const PLAY_FAILED = "Couldn't play it. Try again in a moment.";

interface Now {
  id: string;
  state: Exclude<AudioState, "idle">;
}

let player: HTMLAudioElement | null = null;
let now: Now | null = null;
/** Each play gets a number, so a stopped one can't change the state of the one after it. */
let run = 0;
const listeners = new Set<() => void>();

function set(next: Now | null): void {
  now = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether this browser can play audio at all. */
export function canPlay(): boolean {
  return typeof window !== "undefined" && typeof window.Audio === "function";
}

/** Show what's playing on the lock screen and in the phone's media controls. */
function describe(title: string): void {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator))
    return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artist: "Tailr Daily Read",
    });
  } catch {
    // Older browsers: no lock-screen title, the audio still plays.
  }
}

/** Play `src` as `id`, stopping whatever was playing before. */
export function play(
  id: string,
  src: string,
  {
    title,
    onError,
  }: { title?: string; onError?: (message: string) => void } = {},
): void {
  if (!canPlay()) return;
  player?.pause();
  const audio = new Audio();
  player = audio;
  const mine = ++run;
  const mineStill = () => run === mine;
  const fail = () => {
    if (!mineStill()) return;
    set(null);
    onError?.(PLAY_FAILED);
  };
  set({ id, state: "loading" });
  audio.onplaying = () => mineStill() && set({ id, state: "playing" });
  audio.onwaiting = () => mineStill() && set({ id, state: "loading" });
  audio.onended = () => mineStill() && set(null);
  audio.onerror = fail;
  audio.src = src;
  if (title) describe(title);
  // Older browsers return nothing from play(); the events above still report.
  const started = audio.play() as Promise<void> | undefined;
  started?.catch((error: unknown) => {
    // A newer play() interrupted this one: not a failure.
    if (error instanceof DOMException && error.name === "AbortError") return;
    fail();
  });
}

/** Stop playing. With an id, only if that is what's playing. */
export function stop(id?: string): void {
  if (id !== undefined && now?.id !== id) return;
  run += 1;
  player?.pause();
  player = null;
  set(null);
}

/** Whether `id` is loading, playing, or neither. */
export function useAudio(id: string): AudioState {
  return useSyncExternalStore(
    subscribe,
    () => (now?.id === id ? now.state : "idle"),
    () => "idle",
  );
}
