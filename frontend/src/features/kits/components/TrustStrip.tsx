import { ChevronDown, ShieldCheck } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import type { Kit } from "../api";
import { trustSummary } from "../status";
import { Keywords, TruthCheck } from "./KitProof";

/** "Why you can trust this": one ruled line, with the full check and keywords on request. */
export function TrustStrip({ kit }: { kit: Kit }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  if (!kit.fact_check && !kit.keywords) return null;

  return (
    <section className="border-b border-line">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={detailsId}
          onClick={() => setOpen((v) => !v)}
          className="grid w-full items-start gap-x-10 gap-y-1 py-4 text-left transition-colors hover:bg-surface-2/60 lg:grid-cols-[15rem_minmax(0,1fr)_auto]"
        >
          <span className="flex items-center gap-2 text-[1.0625rem] font-bold">
            <ShieldCheck aria-hidden className="size-5 text-fit-strong" />
            Why you can trust this
          </span>
          <span className="text-[0.9375rem] font-normal text-ink-2">
            {trustSummary(kit)}
          </span>
          <span className="flex items-center gap-1 text-[0.875rem] font-semibold text-chalk">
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
          className="grid items-start gap-x-10 gap-y-6 border-t border-line pb-6 pt-5 md:grid-cols-2"
        >
          {kit.fact_check && <TruthCheck check={kit.fact_check} />}
          {kit.keywords && <Keywords report={kit.keywords} />}
        </div>
      )}
    </section>
  );
}
