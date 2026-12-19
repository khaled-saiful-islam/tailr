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
    <section aria-labelledby={heading} className="rule-top">
      <h2 id={heading} className="type-heading">
        {title}
      </h2>
      {lead && (
        <p className="mt-3 max-w-[42rem] text-[1.0625rem] text-ink-2">{lead}</p>
      )}
      {children && <div className="mt-6">{children}</div>}
    </section>
  );
}

/** A quiet row under the main action: "Already sent it? Mark as applied". */
export function AsideRow({ children }: { children: ReactNode }) {
  return (
    <div className="rule-dots-top mt-7 flex flex-wrap items-center gap-x-3 gap-y-2 pt-5 text-[0.9375rem]">
      {children}
    </div>
  );
}

/** A quiet text action: ink words on a pink underline that turns teal on hover. */
export const textButton =
  "inline-flex min-h-10 items-center gap-1.5 px-1 font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal";
