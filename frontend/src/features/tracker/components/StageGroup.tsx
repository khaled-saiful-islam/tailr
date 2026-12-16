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
import { STAGE_HINT, STAGE_LABEL, STAGE_MEANING, type Stage } from "../stages";
import { FolderRow, type MoveTo } from "./FolderRow";

export interface RowsProps {
  ids: string[];
  byId: Map<string, Application>;
  onMove: MoveTo;
  /** The application marked sent just now, whose stamp lands. */
  landed: string | null;
  /** Wide screens: rows get a handle to drag them between stages. */
  draggable: boolean;
}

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
        "relative border-b border-line bg-canvas transition-colors hover:bg-surface-2/60",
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
              className="relative z-[1] grid h-9 w-5 cursor-grab touch-none place-items-center rounded-[4px] text-ink-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-chalk active:cursor-grabbing"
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

/** One stage of the path: a divider with its index tab and count, then its rows. */
export function StageGroup({ stage, ...rows }: RowsProps & { stage: Stage }) {
  const { setNodeRef, isOver } = useDroppable({ id: `column:${stage}` });
  const heading = `group-${stage}`;
  return (
    <section aria-labelledby={heading} data-stage={stage}>
      <header className="flex items-end justify-between gap-4 border-b-2 border-[var(--tab)]">
        <h3 className="flex items-center gap-2.5">
          <span id={heading} className="index-tab type-tab">
            {STAGE_LABEL[stage]}
          </span>
          <span className="type-figure text-[0.9375rem] leading-none text-ink-3">
            {rows.ids.length}
            <span className="sr-only">
              {rows.ids.length === 1 ? " application" : " applications"}
            </span>
          </span>
        </h3>
        <p className="hidden pb-1.5 text-[0.8125rem] text-ink-3 sm:block">
          {STAGE_MEANING[stage]}
        </p>
      </header>
      <SortableContext
        id={stage}
        items={rows.ids}
        strategy={verticalListSortingStrategy}
      >
        <ol
          ref={setNodeRef}
          className={cn("min-h-12 transition-colors", isOver && "bg-surface-2")}
        >
          <Rows {...rows} />
          {rows.ids.length === 0 && (
            <li className="border-b border-line py-3.5 text-[0.9375rem] text-ink-3 sm:px-2">
              {STAGE_HINT[stage]}
            </li>
          )}
        </ol>
      </SortableContext>
    </section>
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
      aria-labelledby="group-rejected"
      data-stage="closed"
      className={cn("transition-colors", isOver && "bg-pin-soft")}
    >
      <h3>
        <button
          type="button"
          onClick={() => setShown((value) => !value)}
          aria-expanded={open}
          aria-controls="closed-rows"
          disabled={count === 0}
          className="flex w-full items-end justify-between gap-4 border-b-2 border-[var(--tab)] text-left disabled:cursor-default"
        >
          <span className="flex items-center gap-2.5">
            <span id="group-rejected" className="index-tab type-tab">
              {STAGE_LABEL.rejected}
            </span>
            <span className="type-figure text-[0.9375rem] leading-none text-ink-3">
              {count}
            </span>
          </span>
          <span className="flex items-center gap-1.5 pb-1.5 text-[0.875rem] text-ink-2">
            {dragging
              ? "Drop here to close it"
              : count
                ? open
                  ? "Hide"
                  : "Show"
                : STAGE_HINT.rejected}
            {!dragging && count > 0 && (
              <ChevronDown
                className={cn("size-4", open && "rotate-180")}
                aria-hidden
              />
            )}
          </span>
        </button>
      </h3>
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
    </section>
  );
}
