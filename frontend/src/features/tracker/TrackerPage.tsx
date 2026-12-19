import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useMomentum } from "@/features/momentum/api";
import { AddJobDialog } from "@/features/kits/components/AddJobDialog";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useBoard, type Application } from "./api";
import { Folder } from "./components/Folder";
import { StageSwatch } from "./components/StageSwatch";
import { folderLede, progressSentence } from "./next";
import { isSending, PATH, type Stage } from "./stages";
import { useMove } from "./useMove";

/** Nothing on the board yet: the five stages printed blank, and the way in. */
function Empty() {
  return (
    <section aria-labelledby="empty-heading" className="rule-top mt-14">
      <h2 id="empty-heading" className="type-heading">
        No applications yet
      </h2>
      <p className="mt-2 max-w-[38rem] text-ink-2">
        A job lands here when you save it or prepare an application for it. Each
        one then shows what to do next, from preparing it to following up.
      </p>
      <div aria-hidden className="mt-6 flex flex-wrap gap-1.5">
        {PATH.map((stage) => (
          <StageSwatch key={stage} stage={stage} count={0} />
        ))}
      </div>
      <Button asChild className="mt-6">
        <Link to="/jobs">See your jobs</Link>
      </Button>
    </section>
  );
}

/** A job found somewhere else: the board's one way in, on a pale teal ticket. */
function AddTicket({ primary }: { primary: boolean }) {
  return (
    <aside
      aria-labelledby="add-heading"
      className="panel-teal flex flex-col items-start gap-3 p-5 sm:p-6"
    >
      <h2
        id="add-heading"
        className="type-heading text-[1.5rem] leading-[1.05] lg:text-[1.6875rem]"
      >
        Found a job somewhere else?
      </h2>
      <p className="text-[0.9375rem] text-ink-2">
        Paste its link. Tailr shows how well you match and can prepare your
        application, the same as for the jobs it finds.
      </p>
      <AddJobDialog variant={primary ? "primary" : "secondary"} />
    </aside>
  );
}

/** Every job you're going for, stage by stage: the further along, the denser the print. */
export function TrackerPage() {
  const board = useBoard();
  const momentum = useMomentum();
  const move = useMove();
  const wide = useMediaQuery("(min-width: 1024px)");
  const [params] = useSearchParams();
  // The application marked sent just now: its stamp lands, once.
  const [landed, setLanded] = useState<string | null>(null);

  // Old links (notifications, reminders) opened a side sheet: open the page instead.
  const legacy = params.get("open");
  if (legacy) return <Navigate to={`/applications/${legacy}`} replace />;

  const items = board.data?.items ?? [];
  const onMove = (app: Application, stage: Stage, position?: number) => {
    if (isSending(app.stage, stage)) setLanded(app.id);
    move(app, stage, position);
  };
  const empty = board.isSuccess && items.length === 0;

  return (
    <div className="page-wrap pb-16 pt-8 lg:pt-12">
      <header className="grid items-start gap-x-14 gap-y-7 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,25rem)]">
        <div className="min-w-0 lg:pt-2">
          <h1 className="type-title">Applications</h1>
          {items.length > 0 && (
            <p className="mt-4 max-w-[38rem] text-[1.0625rem] text-ink-2 sm:text-[1.125rem]">
              {folderLede(items, momentum.data?.goal.done)}
            </p>
          )}
        </div>
        {/* With nothing on the board, finding a job comes first and this goes quiet. */}
        <AddTicket primary={!empty} />
      </header>

      {board.isPending ? (
        <div className="grid min-h-[40vh] place-items-center">
          <Spinner className="size-7 text-ink-3" />
        </div>
      ) : board.isError ? (
        <p role="alert" className="mt-10 text-ink-2">
          {board.error.message}
        </p>
      ) : items.length === 0 ? (
        <Empty />
      ) : (
        <>
          <section aria-labelledby="folder-heading" className="mt-14 lg:mt-16">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2
                id="folder-heading"
                className="type-heading flex items-baseline gap-2.5"
              >
                All applications
                <span className="type-figure text-[1.25rem] text-ink-3">
                  {items.length}
                </span>
              </h2>
              <p className="text-[0.875rem] text-ink-2">
                The denser the print, the further along it is.
              </p>
            </div>
            <Folder
              items={items}
              onMove={onMove}
              landed={landed}
              draggable={wide}
              className="mt-7"
            />
          </section>
          {momentum.data && (
            <p className="rule-dots-top mt-16 max-w-[48rem] pt-4 text-[0.9375rem] text-ink-2">
              {progressSentence(momentum.data.funnel)}
            </p>
          )}
        </>
      )}
    </div>
  );
}
