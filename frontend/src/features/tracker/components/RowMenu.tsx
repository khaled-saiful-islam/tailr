import { MoreHorizontal, RotateCcw, Trash2, X } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { cn } from "@/lib/cn";
import { useRemoveApplication, type Application } from "../api";
import type { MoveTo } from "./FolderRow";

/** A menu item: it highlights in the pale teal ink. */
export const menuItem =
  "flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[2px] px-2.5 py-2 text-[0.9375rem] outline-none data-[highlighted]:bg-teal-tint";

/** A floating sheet: a fresh sheet with a 1.5px ink edge and the sheet shadow. */
export const menuSheet =
  "z-50 w-60 animate-pop rounded-sheet border-[1.5px] border-ink bg-surface p-1.5 text-ink shadow-sheet";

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
          className="grid size-10 place-items-center rounded-full text-ink-2 transition-colors hover:bg-teal-tint hover:text-ink data-[state=open]:bg-teal-tint data-[state=open]:text-ink"
        >
          <MoreHorizontal className="size-4" aria-hidden />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={6}
            className={menuSheet}
          >
            {closed ? (
              <DropdownMenu.Item
                className={menuItem}
                onSelect={() =>
                  onMove(app, app.applied_at ? "applied" : "saved")
                }
              >
                <RotateCcw className="size-4 text-ink-2" aria-hidden />
                Reopen it
              </DropdownMenu.Item>
            ) : (
              <DropdownMenu.Item
                className={menuItem}
                onSelect={() => onMove(app, "rejected")}
              >
                <X className="size-4 text-ink-2" aria-hidden />
                It didn't work out
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Separator className="rule-dots my-1 h-1" />
            <DropdownMenu.Item
              className={cn(menuItem, "text-pin")}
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
