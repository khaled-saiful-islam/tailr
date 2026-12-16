import { FileUp } from "lucide-react";
import { useId, useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";

const ACCEPT = ".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp,application/pdf,image/*";
export const MAX_MB = 10;

interface DropzoneProps {
  busy: boolean;
  onFile: (file: File) => void;
  onReject: (message: string) => void;
}

/** One place to drop your CV, or a button to choose it. */
export function Dropzone({ busy, onFile, onReject }: DropzoneProps) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const hintId = useId();

  const take = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) {
      onReject(
        `That file is larger than ${MAX_MB} MB. Try a smaller PDF or a photo.`,
      );
      return;
    }
    onFile(file);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    if (!busy) take(event.dataTransfer.files);
  };

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!busy) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={cn(
        "flex min-h-[17rem] flex-col items-center justify-center rounded-panel border-2 border-dashed px-6 py-12 text-center transition-colors",
        over
          ? "border-hue-profile bg-[color-mix(in_oklab,var(--hue-profile)_7%,var(--canvas))]"
          : "border-ink-3/60",
      )}
    >
      {busy ? (
        <Spinner className="size-7 text-ink-2" label="Uploading" />
      ) : (
        <FileUp className="size-8 text-ink-2" strokeWidth={1.75} aria-hidden />
      )}
      <p className="type-heading mt-5">
        {busy
          ? "Uploading your CV"
          : over
            ? "Drop it here"
            : "Drop your CV here"}
      </p>
      <p id={hintId} className="mt-2 max-w-[24rem] text-ink-2">
        PDF, Word or a clear photo of your CV, up to {MAX_MB} MB.
      </p>
      <Button
        className="mt-6"
        variant="primary"
        size="lg"
        disabled={busy}
        onClick={() => input.current?.click()}
        aria-describedby={hintId}
      >
        Choose a file
      </Button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          take(event.target.files);
          event.target.value = "";
        }}
      />
    </div>
  );
}
