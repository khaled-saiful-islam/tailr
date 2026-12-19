import { Check } from "lucide-react";
import { useLocation } from "react-router";
import { Spinner } from "@/components/ui/Spinner";
import { isActive, useTaskList } from "@/features/tasks/api";
import { cn } from "@/lib/cn";
import { STEPS, stepOf } from "../steps";
import type { Post } from "../types";

/** A step's mark: a teal disc with a check once done, the spinner now, a ring to come. */
function StepMark({ state }: { state: "done" | "now" | "next" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-full",
        state === "done" && "bg-teal-deep text-on-deep",
        state === "now" && "bg-pink text-on-pink",
        state === "next" && "shadow-[inset_0_0_0_1.5px_var(--ink-3)]",
      )}
    >
      {state === "done" ? (
        <Check className="size-4" strokeWidth={3} />
      ) : state === "now" ? (
        <Spinner className="size-4" />
      ) : null}
    </span>
  );
}

/**
 * While Tailr writes the explainer: what it's doing, step by step, on a teal ticket; and
 * the post's own summary to read meanwhile, when the page knows it.
 */
export function ExplainerWriting({ post }: { post: Post | undefined }) {
  const { pathname } = useLocation();
  const tasks = useTaskList();
  const task = tasks.data?.items.find(
    (item) => item.link === pathname && isActive(item),
  );
  const at = stepOf(task?.stage);
  return (
    <>
      <div role="status" className="panel-teal max-w-[40rem] px-5 py-6 md:px-7">
        <p className="font-display text-[1.5rem] font-[750] leading-[1.05] [font-stretch:75%] md:text-[1.75rem]">
          Tailr is writing your explainer. About 20 seconds.
        </p>
        <p className="mt-2 text-ink-2">
          You can leave this page: it keeps going under Working on it, and opens
          straight away next time.
        </p>
        <ol className="mt-5">
          {STEPS.map((step, index) => {
            const state = index < at ? "done" : index === at ? "now" : "next";
            return (
              <li
                key={step}
                aria-current={state === "now" ? "step" : undefined}
                className="rule-dots flex items-center gap-3 pb-3 pt-2.5 last:[background:none]"
              >
                <StepMark state={state} />
                <span
                  className={cn(
                    state === "now" && "font-semibold",
                    state === "next" ? "text-ink-3" : "text-ink",
                  )}
                >
                  {step}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      {post?.summary && (
        <section aria-label="While you wait" className="mt-10 max-w-[40rem]">
          <p className="type-label text-ink-3">While you wait, the summary</p>
          <p className="mt-2 text-[1.0625rem] leading-[1.7] text-ink-2">
            {post.summary}
          </p>
        </section>
      )}
    </>
  );
}
