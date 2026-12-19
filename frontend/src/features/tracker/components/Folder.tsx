import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { GripVertical } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";
import type { Application } from "../api";
import {
  columnOf,
  moveCard,
  positionAt,
  toColumns,
  type Columns,
} from "../board";
import { inkOf, PATH, STAGE_LABEL, STAGES, type Stage } from "../stages";
import { ClosedGroup, StageGroup } from "./StageGroup";

interface FolderProps {
  items: Application[];
  /** Move to a stage; a drag also says where in the stage it was dropped. */
  onMove: (app: Application, stage: Stage, position?: number) => void;
  landed: string | null;
  /** Wide screens: rows can be dragged between stages by their handle. */
  draggable: boolean;
  className?: string;
}

function describe(app: Application | undefined): string {
  return app ? `${app.job.title} at ${app.job.company}` : "The application";
}

/** Up and Down move within a stage; Left and Right jump to the stage before or after. */
function useKeyboardCoordinates(columns: Columns): KeyboardCoordinateGetter {
  const latest = useRef(columns);
  latest.current = columns;
  return useMemo<KeyboardCoordinateGetter>(
    () => (event, args) => {
      const sideways =
        event.code === "ArrowLeft" || event.code === "ArrowRight";
      const { active, droppableRects } = args.context;
      if (!sideways || !active) return sortableKeyboardCoordinates(event, args);
      const here = columnOf(latest.current, String(active.id));
      const next = here
        ? STAGES[STAGES.indexOf(here) + (event.code === "ArrowRight" ? 1 : -1)]
        : undefined;
      const rect = next ? droppableRects.get(`column:${next}`) : undefined;
      event.preventDefault();
      return rect ? { x: rect.left + 10, y: rect.top + 10 } : undefined;
    },
    [],
  );
}

/**
 * Every application, grouped by stage in path order, "Not successful" folded at the
 * bottom. On wide screens a row's handle drags it to another stage (or Space, then
 * the arrow keys); everywhere, its button takes the one step forward.
 */
export function Folder({
  items,
  onMove,
  landed,
  draggable,
  className,
}: FolderProps) {
  const [columns, setColumns] = useState<Columns>(() => toColumns(items));
  const [active, setActive] = useState<string | null>(null);
  const byId = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );

  // Follow the server's list, except mid-drag. A dropped row stays where it was
  // dropped until the list catches up.
  const dragging = useRef(false);
  useEffect(() => {
    if (!dragging.current) setColumns(toColumns(items));
  }, [items]);

  const keyboardCoordinates = useKeyboardCoordinates(columns);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 220, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: keyboardCoordinates,
      keyboardCodes: {
        start: ["Space", "Enter"],
        cancel: ["Escape"],
        end: ["Space", "Enter"],
      },
    }),
  );

  const stageName = (id: string | number | undefined) => {
    if (id === undefined) return "";
    const stage = columnOf(columns, String(id));
    return stage ? STAGE_LABEL[stage] : "";
  };
  const named = (id: string | number) => describe(byId.get(String(id)));
  const announcements: Announcements = {
    onDragStart: ({ active: a }) =>
      `Picked up ${named(a.id)}. Up and Down move it within a stage, Left and Right to another stage. Space to drop, Escape to cancel.`,
    onDragOver: ({ active: a, over }) =>
      over ? `${named(a.id)} is over ${stageName(over.id)}.` : undefined,
    onDragEnd: ({ active: a, over }) =>
      over
        ? `${named(a.id)} moved to ${stageName(over.id)}.`
        : `${named(a.id)} put back.`,
    onDragCancel: ({ active: a }) =>
      `Cancelled. ${named(a.id)} is back where it was.`,
  };

  const start = ({ active: a }: DragStartEvent) => {
    dragging.current = true;
    setActive(String(a.id));
  };

  const over = ({ active: a, over: target }: DragOverEvent) => {
    if (!target) return;
    const id = String(a.id);
    const from = columnOf(columns, id);
    const to = columnOf(columns, String(target.id));
    if (!from || !to || from === to) return;
    const overIndex = String(target.id).startsWith("column:")
      ? columns[to].length
      : columns[to].indexOf(String(target.id));
    setColumns(moveCard(columns, id, to, overIndex));
  };

  const end = ({ active: a, over: target }: DragEndEvent) => {
    const id = String(a.id);
    dragging.current = false;
    setActive(null);
    const original = byId.get(id);
    const stage = columnOf(columns, id);
    if (!target || !original || !stage) {
      setColumns(toColumns(items));
      return;
    }
    let next = columns;
    const overId = String(target.id);
    if (!overId.startsWith("column:") && columns[stage].includes(overId)) {
      next = {
        ...columns,
        [stage]: arrayMove(
          columns[stage],
          columns[stage].indexOf(id),
          columns[stage].indexOf(overId),
        ),
      };
      setColumns(next);
    }
    const index = next[stage].indexOf(id);
    const positions = new Map(items.map((item) => [item.id, item.position]));
    const before = toColumns(items)[original.stage].indexOf(id);
    if (stage === original.stage && index === before) return;
    onMove(original, stage, positionAt(next[stage], index, positions));
  };

  const dragged = active ? byId.get(active) : undefined;
  const rows = {
    byId,
    onMove: (app: Application, stage: Stage) => onMove(app, stage),
    landed,
    draggable,
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={start}
      onDragOver={over}
      onDragEnd={end}
      onDragCancel={() => {
        dragging.current = false;
        setActive(null);
        setColumns(toColumns(items));
      }}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "Press Space to pick it up. Up and Down move it within a stage, Left and Right to another stage. Space again to drop it.",
        },
      }}
    >
      <div className={cn("flex flex-col gap-14", className)}>
        {PATH.map((stage) => (
          <StageGroup
            key={stage}
            stage={stage}
            ids={columns[stage]}
            {...rows}
          />
        ))}
        <ClosedGroup
          ids={columns.rejected}
          dragging={Boolean(active)}
          {...rows}
        />
      </div>
      {/* In the body, so nothing transformed above it can shift the lifted row. */}
      {createPortal(
        <DragOverlay dropAnimation={{ duration: 180 }}>
          {dragged ? (
            <div
              // The lifted row prints in the ink of the stage it's over.
              data-stage={inkOf(columnOf(columns, dragged.id) ?? dragged.stage)}
              className="flex max-w-[30rem] cursor-grabbing items-start gap-3 rounded-sheet border-[1.5px] border-ink bg-surface py-3 pl-2 pr-4 shadow-sheet"
            >
              <GripVertical
                className="mt-1 size-4 shrink-0 text-ink"
                aria-hidden
              />
              <div className="min-w-0">
                <p className="text-[1.0625rem] font-semibold leading-snug">
                  {dragged.job.title}
                </p>
                <p className="text-[0.9375rem] text-ink-2">
                  {dragged.job.company}
                </p>
              </div>
              <i
                aria-hidden
                className="halftone ink-speckle ml-auto block h-7 w-10 shrink-0"
              />
            </div>
          ) : null}
        </DragOverlay>,
        document.body,
      )}
    </DndContext>
  );
}
