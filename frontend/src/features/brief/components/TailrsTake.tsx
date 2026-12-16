import { cn } from "@/lib/cn";

/**
 * Tailr's one-line read on a job, written by the AI. The chalk label marks it as Tailr's
 * opinion rather than a fact from the ad; no box, no underline, so it never looks like a link.
 */
export function TailrsTake({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <figure className={cn(className)}>
      <figcaption className="type-label flex items-center gap-1.5 text-chalk">
        Tailr's take
      </figcaption>
      <p className="mt-1.5 leading-relaxed text-ink">{text}</p>
    </figure>
  );
}
