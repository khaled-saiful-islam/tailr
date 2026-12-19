import { ChevronDown, ShieldCheck } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import type { Kit } from "../api";
import { trustSummary } from "../status";
import { Keywords, TruthCheck } from "./KitProof";

/**
 * "Why you can trust this": the truth check on a pale teal ticket, one line until asked,
 * then the full check (with any lines Tailr fixed) and the job's keywords.
 */
export function TrustStrip({ kit }: { kit: Kit }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  if (!kit.fact_check && !kit.keywords) return null;

  return (
    <section className="panel-teal mt-6 px-5 sm:px-6">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={detailsId}
          onClick={() => setOpen((v) => !v)}
          className="group grid w-full items-start gap-x-8 gap-y-1.5 rounded-[2px] py-4 text-left lg:grid-cols-[15rem_minmax(0,1fr)_auto]"
        >
          <span className="flex items-center gap-2 text-[1.0625rem] font-bold">
            <ShieldCheck aria-hidden className="size-5 text-teal-deep" />
            Why you can trust this
          </span>
          <span className="text-[0.9375rem] font-normal text-ink-2">
            {trustSummary(kit)}
          </span>
          <span className="flex items-center gap-1 text-[0.9375rem] font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] group-hover:decoration-teal">
            {open ? "Hide details" : "Show details"}
            <ChevronDown
              aria-hidden
              className={cn(
                "size-4 transition-transform duration-200",
                open && "rotate-180",
              )}
            />
          </span>
        </button>
      </h2>
      {open && (
        <div
          id={detailsId}
          className="rule-dots-top grid items-start gap-x-10 gap-y-7 pb-6 pt-5 md:grid-cols-2"
        >
          {kit.fact_check && <TruthCheck check={kit.fact_check} />}
          {kit.keywords && <Keywords report={kit.keywords} />}
        </div>
      )}
    </section>
  );
}
