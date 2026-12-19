import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { ChevronDown, GripVertical } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { Application } from "../api";
import {
  inkOf,
  STAGE_HINT,
  STAGE_LABEL,
  STAGE_MEANING,
  type Stage,
} from "../stages";
import { FolderRow, type MoveTo } from "./FolderRow";
import { StageSwatch } from "./StageSwatch";

export interface RowsProps {
  ids: string[];
  byId: Map<string, Application>;
  onMove: MoveTo;
  /** The application marked sent just now, whose stamp lands. */
  landed: string | null;
  /** Wide screens: rows get a handle to drag them between stages. */
  draggable: boolean;
}

/** A stage opens under a teal rule: its plate on the left from 1024px, its rows beside it. */
const section =
  "rule-top grid scroll-mt-24 gap-x-10 gap-y-3 lg:grid-cols-[13rem_minmax(0,1fr)]";

function SortableRow({
  app,
  onMove,
  landed,
  draggable,
}: {
  app: Application;
  onMove: MoveTo;
  landed: boolean;
  draggable: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: app.id, disabled: !draggable });
  return (
    <li
      ref={setNodeRef}
      style={{
        transform: transform
          ? `translate3d(${transform.x}px, ${transform.y}px, 0)`
          : undefined,
        transition,
      }}
      className={cn(
        "rule-dots hover-lift relative",
        isDragging && "opacity-35",
      )}
    >
      <FolderRow
        app={app}
        onMove={onMove}
        landed={landed}
        handle={
          draggable ? (
            <button
              ref={setActivatorNodeRef}
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`Move ${app.job.title} at ${app.job.company}`}
              className="relative z-[1] grid h-10 w-5 cursor-grab touch-none place-items-center rounded-[2px] text-ink-3 hover:bg-teal-tint hover:text-ink active:cursor-grabbing"
            >
              <GripVertical className="size-4" aria-hidden />
            </button>
          ) : undefined
        }
      />
    </li>
  );
}

function Rows({ ids, byId, onMove, landed, draggable }: RowsProps) {
  return ids.map((id) => {
    const app = byId.get(id);
    return app ? (
      <SortableRow
        key={id}
        app={app}
        onMove={onMove}
        landed={landed === id}
        draggable={draggable}
      />
    ) : null;
  });
}

/**
 * A stage's plate: its name and count, the halftone printed one block per application,
 * and what the stage holds.
 */
function StagePlate({
  stage,
  count,
  headingId,
}: {
  stage: Stage;
  count: number;
  headingId: string;
}) {
  return (
    <header className="flex flex-col gap-2.5 lg:gap-3">
      <h3 className="flex items-baseline justify-between gap-4">
        <span id={headingId} className="type-heading">
          {STAGE_LABEL[stage]}
        </span>
        <span className="type-figure text-[1.875rem] leading-[0.8]">
          {count}
          <span className="sr-only">
            {count === 1 ? " application" : " applications"}
          </span>
        </span>
      </h3>
      <div className="flex items-center gap-x-4 gap-y-3 lg:flex-col lg:items-start">
        <StageSwatch stage={stage} count={count} className="shrink-0" />
        <p className="text-[0.875rem] leading-snug text-ink-2">
          {STAGE_MEANING[stage]}
        </p>
      </div>
    </header>
  );
}

/** One stage of the path: its plate, then its rows on dotted rules. */
export function StageGroup({ stage, ...rows }: RowsProps & { stage: Stage }) {
  const { setNodeRef, isOver } = useDroppable({ id: `column:${stage}` });
  const heading = `group-${stage}`;
  return (
    <section
      id={`stage-${stage}`}
      aria-labelledby={heading}
      data-stage={inkOf(stage)}
      className={section}
    >
      <StagePlate stage={stage} count={rows.ids.length} headingId={heading} />
      <SortableContext
        id={stage}
        items={rows.ids}
        strategy={verticalListSortingStrategy}
      >
        <ol
          ref={setNodeRef}
          className={cn(
            "min-h-14 rounded-[2px] transition-colors",
            isOver && "bg-teal-tint/60",
          )}
        >
          <Rows {...rows} />
          {rows.ids.length === 0 && (
            <li className="rule-dots py-4 text-[0.9375rem] text-ink-2 sm:px-2">
              {STAGE_HINT[stage]}
            </li>
          )}
        </ol>
      </SortableContext>
    </section>
  );
}

function DropHere({ over }: { over: boolean }) {
  return (
    <p
      className={cn(
        "grid min-h-16 place-items-center rounded-[2px] border-[1.5px] border-dashed px-4 text-center text-[0.9375rem] font-semibold",
        over ? "border-pink-deep text-ink" : "border-ink-3 text-ink-2",
      )}
    >
      Drop here to close it
    </p>
  );
}

function Toggle({
  open,
  count,
  onToggle,
}: {
  open: boolean;
  count: number;
  onToggle: () => void;
}) {
  const many = count === 1 ? "1 application" : `${count} applications`;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls="closed-rows"
      className="inline-flex min-h-11 items-center gap-1.5 px-0.5 text-[0.9375rem] font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
    >
      {open ? `Hide ${count === 1 ? "it" : "them"}` : `Show ${many}`}
      <ChevronDown
        className={cn("size-4 transition-transform", open && "rotate-180")}
        aria-hidden
      />
    </button>
  );
}

/** "Not successful", folded away at the bottom; while dragging, a place to drop. */
export function ClosedGroup({
  dragging,
  ...rows
}: RowsProps & { dragging: boolean }) {
  const [shown, setShown] = useState(false);
  const { setNodeRef, isOver } = useDroppable({ id: "column:rejected" });
  const count = rows.ids.length;
  const open = shown && !dragging && count > 0;
  return (
    <section
      ref={setNodeRef}
      id="stage-rejected"
      aria-labelledby="group-rejected"
      data-stage="closed"
      className={section}
    >
      <StagePlate stage="rejected" count={count} headingId="group-rejected" />
      <div>
        {dragging ? (
          <DropHere over={isOver} />
        ) : count === 0 ? (
          <p className="rule-dots py-4 text-[0.9375rem] text-ink-2 sm:px-2">
            {STAGE_HINT.rejected}
          </p>
        ) : (
          <div className={cn("sm:px-2", open && "rule-dots pb-2")}>
            <Toggle
              open={open}
              count={count}
              onToggle={() => setShown((value) => !value)}
            />
          </div>
        )}
        {open && (
          <SortableContext
            id="rejected"
            items={rows.ids}
            strategy={verticalListSortingStrategy}
          >
            <ol id="closed-rows">
              <Rows {...rows} />
            </ol>
          </SortableContext>
        )}
      </div>
    </section>
  );
}
