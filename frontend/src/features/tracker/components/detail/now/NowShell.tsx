import { useId, type ReactNode } from "react";
import type { ApplicationDetail } from "../../../api";
import type { Stage } from "../../../stages";

export interface NowProps {
  app: ApplicationDetail;
  onMove: (stage: Stage) => void;
}

/** The first section on an application's page: what to do now, said once, with its buttons. */
export function NowShell({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: ReactNode;
  children?: ReactNode;
}) {
  const heading = useId();
  return (
    <section aria-labelledby={heading}>
      <h2 id={heading} className="type-heading border-b-2 border-ink pb-3">
        {title}
      </h2>
      {lead && <p className="mt-4 max-w-[42rem] text-ink-2">{lead}</p>}
      {children && <div className="mt-6">{children}</div>}
    </section>
  );
}

/** A quiet row under the main action: "Already sent it? Mark as applied". */
export function AsideRow({ children }: { children: ReactNode }) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-4 text-[0.9375rem]">
      {children}
    </div>
  );
}

export const textButton =
  "inline-flex min-h-9 items-center gap-1.5 rounded-control px-2 font-semibold text-chalk underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-chalk";
