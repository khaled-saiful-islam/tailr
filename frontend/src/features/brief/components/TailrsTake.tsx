import { cn } from "@/lib/cn";

/**
 * Tailr's one-line read on a job, written by the AI: a pale teal slip inside a dashed
 * edge, labelled, so it reads as Tailr's opinion rather than a fact from the ad.
 */
export function TailrsTake({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <figure className={cn("chalk-mark max-w-[46rem] px-4 py-3", className)}>
      <figcaption className="type-label text-teal-deep">
        Tailr's take
      </figcaption>
      <p className="mt-1 text-[1.0625rem] leading-relaxed text-ink">{text}</p>
    </figure>
  );
}
