import { Check } from "lucide-react";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";
import { STAGES, stageIndex } from "../options";

/** The application being prepared: its three stages as rows, the running one turning. */
export function KitBuilding({ stage }: { stage: string }) {
  const current = stageIndex(stage);
  return (
    <section aria-labelledby="building-heading" aria-live="polite">
      <h2
        id="building-heading"
        className="type-heading border-b-2 border-ink pb-3"
      >
        Preparing your application…
      </h2>
      <p className="mt-3 max-w-[40rem] text-ink-2">
        This takes a minute or two. You can leave this page; Tailr keeps going
        and lets you know when your application is ready.
      </p>

      <ol className="mt-4 max-w-[44rem]">
        {STAGES.map((item, index) => {
          const done = index < current;
          const active = index === current;
          return (
            <li
              key={item.key}
              className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-4 border-b border-line py-4"
            >
              <span
                className={cn(
                  "grid size-8 place-items-center",
                  done && "text-fit-strong",
                  !done && !active && "text-ink-3",
                )}
              >
                {done ? (
                  <Check className="size-5" strokeWidth={3} aria-hidden />
                ) : active ? (
                  <Spinner className="size-5" label={item.label} />
                ) : (
                  <span className="type-figure text-[1.375rem] leading-none">
                    {index + 1}
                  </span>
                )}
              </span>
              <span className={cn("pt-1", !done && !active && "text-ink-2")}>
                <span className="block font-semibold">{item.label}</span>
                <span className="block text-[0.9375rem] text-ink-2">
                  {item.detail}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
