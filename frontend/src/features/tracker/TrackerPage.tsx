import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useMomentum } from "@/features/momentum/api";
import { AddJobDialog } from "@/features/kits/components/AddJobDialog";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useBoard, type Application } from "./api";
import { Folder } from "./components/Folder";
import { folderLede, progressSentence } from "./next";
import { isSending, type Stage } from "./stages";
import { useMove } from "./useMove";

function Empty() {
  return (
    <section className="mt-12 border-t-2 border-ink pt-6">
      <h2 className="type-heading">No applications yet</h2>
      <p className="mt-2 max-w-[36rem] text-ink-2">
        A job lands here when you save it or prepare an application for it. Each
        one then shows what to do next, from preparing it to following up.
      </p>
      <Button asChild className="mt-6">
        <Link to="/jobs">See your jobs</Link>
      </Button>
    </section>
  );
}

/** Every job you're going for: what needs you now, then the folder, stage by stage. */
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

  return (
    <div className="mx-auto w-full max-w-[80rem] px-5 pb-16 pt-8 sm:px-8 lg:px-10 xl:px-16 lg:pt-12">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="min-w-0">
          <h1 className="type-title">Applications</h1>
          {items.length > 0 && (
            <p className="mt-2 text-[1.0625rem] text-ink-2">
              {folderLede(items, momentum.data?.goal)}
            </p>
          )}
        </div>
        <AddJobDialog variant="primary" />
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
          <section aria-labelledby="folder-heading" className="mt-12">
            <h2
              id="folder-heading"
              className="type-heading flex items-baseline gap-2.5"
            >
              All applications
              <span className="type-figure text-base text-ink-3">
                {items.length}
              </span>
            </h2>
            <Folder
              items={items}
              onMove={onMove}
              landed={landed}
              draggable={wide}
              className="mt-6"
            />
          </section>
          {momentum.data && (
            <p className="mt-14 border-t border-line pt-4 text-[0.9375rem] text-ink-2">
              {progressSentence(momentum.data.funnel)}
            </p>
          )}
        </>
      )}
    </div>
  );
}
