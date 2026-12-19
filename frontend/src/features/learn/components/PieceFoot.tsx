import { ExternalLink, Flag } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/controls";
import { useReportPiece } from "../api";
import type { Piece } from "../types";
import { sourcesLine } from "../words";

const NOTE_MAX = 500;

/** A short form: what's wrong (optional), then send. Sending hides the piece for you. */
function ReportForm({
  pieceId,
  onCancel,
  onSent,
}: {
  pieceId: string;
  onCancel: () => void;
  onSent: () => void;
}) {
  const [note, setNote] = useState("");
  const noteId = useId();
  const hintId = useId();
  const report = useReportPiece();
  const send = () =>
    report.mutate(
      { pieceId, note: note.trim() || null },
      { onSuccess: onSent },
    );

  return (
    <form
      className="mt-4 flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <label htmlFor={noteId} className="type-label">
        What's wrong? (optional)
      </label>
      <TextArea
        id={noteId}
        value={note}
        maxLength={NOTE_MAX}
        aria-describedby={hintId}
        onChange={(event) => setNote(event.target.value)}
        placeholder="For example: step 3 fails, or the tool isn't free any more"
      />
      <p id={hintId} className="text-[0.8125rem] text-ink-3">
        {note.length} of {NOTE_MAX} letters. Tailr hides this for you and
        someone checks it.
      </p>
      {report.isError && (
        <p role="alert" className="text-pin">
          {report.error.message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button type="submit" variant="secondary" loading={report.isPending}>
          Send report
        </Button>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 font-semibold text-ink-2 underline decoration-pink decoration-2 underline-offset-[0.3em] hover:text-ink hover:decoration-teal"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

/** The foot of every explainer: where it comes from, when it was checked, and a way to say it's wrong. */
export function PieceFoot({
  piece,
  onReported,
}: {
  piece: Piece;
  onReported: () => void;
}) {
  const [reporting, setReporting] = useState(false);
  const line = sourcesLine(piece);
  return (
    <footer className="rule-top mt-14 max-w-[68ch]">
      {piece.sources.length > 0 && (
        <>
          <h2 className="font-display text-[1.625rem] font-[750] leading-none [font-stretch:75%]">
            Sources
          </h2>
          <ul className="mt-2">
            {piece.sources.map((source) => (
              <li key={source.url} className="rule-dots pb-2.5 pt-2">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex min-h-8 items-center gap-2 font-semibold text-ink underline hover:decoration-teal"
                >
                  <ExternalLink
                    className="size-4 shrink-0 text-teal-deep"
                    aria-hidden
                  />
                  {source.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      {line && <p className="mt-3 text-[0.875rem] text-ink-2">{line}</p>}
      {reporting ? (
        <ReportForm
          pieceId={piece.id}
          onCancel={() => setReporting(false)}
          onSent={onReported}
        />
      ) : (
        <button
          type="button"
          onClick={() => setReporting(true)}
          className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-[0.875rem] font-semibold text-ink-2 underline decoration-pink decoration-2 underline-offset-[0.3em] hover:text-ink hover:decoration-teal"
        >
          <Flag className="size-3.5" aria-hidden />
          Report a mistake
        </button>
      )}
    </footer>
  );
}
