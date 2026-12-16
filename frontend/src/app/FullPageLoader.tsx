import { LogoMark } from "@/components/brand/Logo";
import { Spinner } from "@/components/ui/Spinner";

/** While Tailr (or a page of it) loads: the mark, and a small spool turning under it. */
export function FullPageLoader() {
  return (
    <div
      className="grid min-h-dvh place-items-center"
      role="status"
      aria-label="Loading Tailr"
    >
      <div className="flex flex-col items-center gap-4" aria-hidden>
        <LogoMark className="size-10" />
        <Spinner className="size-4 text-ink-3" label="" />
      </div>
    </div>
  );
}
