import { MoreHorizontal, RotateCcw, Trash2, X } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { cn } from "@/lib/cn";
import { useRemoveApplication, type Application } from "../api";
import type { MoveTo } from "./FolderRow";

const item =
  "flex cursor-pointer items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-[0.875rem] outline-none data-[highlighted]:bg-surface-2";

/** Removing takes its notes with it, so it asks first. */
function ConfirmRemove({
  app,
  open,
  onOpenChange,
}: {
  app: Application;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const remove = useRemoveApplication();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !remove.isPending && onOpenChange(next)}
      title="Remove this application?"
      description={`${app.job.title} at ${app.job.company}. Its notes go with it.`}
    >
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          Keep it
        </Button>
        <Button
          variant="danger"
          loading={remove.isPending}
          onClick={() =>
            remove.mutate(app.id, {
              onSuccess: () => {
                onOpenChange(false);
                toast("Removed from Applications.");
              },
              onError: (error) => toast.error(error.message),
            })
          }
        >
          Remove
        </Button>
      </div>
    </Dialog>
  );
}

/** The quiet way out of a row: it didn't work out (or reopen it), or remove it. */
export function RowMenu({ app, onMove }: { app: Application; onMove: MoveTo }) {
  const [confirm, setConfirm] = useState(false);
  const closed = app.stage === "rejected";
  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          aria-label={`More for ${app.job.title} at ${app.job.company}`}
          className="grid size-8 place-items-center rounded-control text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-chalk data-[state=open]:bg-surface-2"
        >
          <MoreHorizontal className="size-4" aria-hidden />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={6}
            className="z-50 w-56 animate-pop rounded-panel border border-line bg-surface p-1.5 text-ink shadow-sheet"
          >
            {closed ? (
              <DropdownMenu.Item
                className={item}
                onSelect={() =>
                  onMove(app, app.applied_at ? "applied" : "saved")
                }
              >
                <RotateCcw className="size-4 text-ink-2" aria-hidden />
                Reopen it
              </DropdownMenu.Item>
            ) : (
              <DropdownMenu.Item
                className={item}
                onSelect={() => onMove(app, "rejected")}
              >
                <X className="size-4 text-ink-2" aria-hidden />
                It didn't work out
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Separator className="my-1 h-px bg-line" />
            <DropdownMenu.Item
              className={cn(item, "text-pin")}
              onSelect={() => setConfirm(true)}
            >
              <Trash2 className="size-4" aria-hidden />
              Remove
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <ConfirmRemove app={app} open={confirm} onOpenChange={setConfirm} />
    </>
  );
}
