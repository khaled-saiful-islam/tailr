import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

/** Asks before a chat's questions and answers are deleted (starting over, or deleting it). */
export function DeleteChatDialog({
  open,
  onOpenChange,
  onConfirm,
  pending,
  error,
  title,
  description,
  confirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  pending: boolean;
  error: string | null;
  title: string;
  description: string;
  /** The button that deletes. */
  confirm: string;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
    >
      {error && (
        <p
          role="alert"
          className="mb-3 text-[0.875rem] font-semibold text-pink-deep"
        >
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button variant="danger" onClick={onConfirm} disabled={pending}>
          {confirm}
        </Button>
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Keep it
        </Button>
      </div>
    </Dialog>
  );
}
