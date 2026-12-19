import {
  Languages,
  ListChecks,
  PenLine,
  RotateCcw,
  ScrollText,
  Wand2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/controls";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";
import { useCvAi, useUndoCv, type Cv } from "../api";

const ACTIONS = [
  {
    action: "polish",
    icon: PenLine,
    title: "Polish every line",
    detail: "Strong verbs, results first, no filler.",
  },
  {
    action: "one_page",
    icon: ListChecks,
    title: "Fit on one page",
    detail: "Keeps your strongest lines and tightens the rest.",
  },
  {
    action: "summary",
    icon: ScrollText,
    title: "New headline and summary",
    detail: "Two or three specific sentences.",
  },
] as const;

/**
 * AI edits run in the background (a few seconds) and are checked against your
 * profile. The last change can always be undone. Shown inside a dialog, so it has no
 * box of its own: the choices are rows on hairlines.
 */
export function AiPanel({
  cv,
  busy,
  onChanged,
}: {
  cv: Cv;
  busy: boolean;
  onChanged: () => void;
}) {
  const ai = useCvAi();
  const [instruction, setInstruction] = useState("");
  const working = cv.status === "working" || ai.isPending;
  const language = cv.options.language ?? "en";
  const otherLanguage = language === "en" ? "ms" : "en";

  const run = (body: Parameters<typeof ai.mutate>[0]) =>
    ai.mutate(body, {
      onSuccess: () => {
        onChanged();
        toast("Editing your CV", {
          description: "Tailr will let you know when it's done.",
        });
      },
      onError: (error) => toast.error(error.message),
    });

  const rowClass =
    "flex w-full items-start gap-3 py-3.5 text-left transition-colors hover:bg-surface-2/60 disabled:cursor-not-allowed disabled:opacity-55";

  return (
    <div className="flex flex-col gap-6">
      <div>
        {busy && !working && (
          <p className="mb-3 text-[0.875rem] text-ink-2">
            Saving your edits first.
          </p>
        )}
        <ul className="border-t border-line">
          {ACTIONS.map((item) => (
            <li key={item.action} className="border-b border-line">
              <button
                type="button"
                disabled={working || busy}
                onClick={() => run({ action: item.action })}
                className={rowClass}
              >
                <item.icon
                  className="mt-0.5 size-4 shrink-0 text-ink-2"
                  aria-hidden
                />
                <span>
                  <span className="block font-semibold">{item.title}</span>
                  <span className="block text-[0.875rem] text-ink-2">
                    {item.detail}
                  </span>
                </span>
              </button>
            </li>
          ))}
          <li className="border-b border-line">
            <button
              type="button"
              disabled={working || busy}
              onClick={() =>
                run({ action: "translate", language: otherLanguage })
              }
              className={rowClass}
            >
              <Languages
                className="mt-0.5 size-4 shrink-0 text-ink-2"
                aria-hidden
              />
              <span>
                <span className="block font-semibold">
                  {otherLanguage === "ms"
                    ? "Translate to Bahasa Malaysia"
                    : "Translate to English"}
                </span>
                <span className="block text-[0.875rem] text-ink-2">
                  Names, tools and numbers stay exactly as they are.
                </span>
              </span>
            </button>
          </li>
        </ul>

        <form
          className="mt-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (instruction.trim())
              run({ action: "custom", instruction: instruction.trim() });
          }}
        >
          <label htmlFor="cv-instruction" className="type-label">
            Or say what you want
          </label>
          <TextArea
            id="cv-instruction"
            className="mt-1.5"
            maxLength={300}
            placeholder="Emphasise leadership and mentoring. Aim at product manager roles."
            value={instruction}
            onChange={(event) => setInstruction(event.target.value)}
          />
          <div className="mt-2 flex justify-end">
            <Button
              type="submit"
              icon={<Wand2 className="size-4" />}
              disabled={!instruction.trim() || working || busy}
              loading={ai.isPending}
            >
              Apply
            </Button>
          </div>
        </form>
      </div>

      {(working || cv.last_action || cv.error) && (
        <LastChange
          cv={cv}
          working={working}
          busy={busy}
          onChanged={onChanged}
        />
      )}
    </div>
  );
}

/** What the last AI edit did, how it was checked, and a way back. */
export function LastChange({
  cv,
  working,
  busy,
  onChanged,
}: {
  cv: Cv;
  working: boolean;
  busy: boolean;
  onChanged: () => void;
}) {
  const undo = useUndoCv();
  const check = cv.last_check;
  const corrected = (check?.issues ?? []).length;
  return (
    <section
      aria-labelledby="cv-last-change"
      className="border-t-2 border-ink pt-3"
    >
      <h3 id="cv-last-change" className="text-[1.0625rem] font-semibold">
        Last change
      </h3>
      {working ? (
        <>
          <p
            role="status"
            className="mt-1 flex items-center gap-2 text-[0.9375rem] text-ink-2"
          >
            <Spinner className="size-4 shrink-0" />
            The AI is editing your CV. It takes a few seconds.
          </p>
        </>
      ) : (
        <>
          {cv.error ? (
            <p className="mt-1 text-pink-deep">{cv.error}</p>
          ) : (
            <p className="mt-1 font-semibold">{cv.last_action}</p>
          )}
          {check && (
            <p className={cn("mt-1.5 text-[0.9375rem] text-ink-2")}>
              {check.lines_checked} lines checked against your profile.{" "}
              {corrected === 0
                ? "Nothing was added that isn't yours."
                : `${corrected} ${corrected === 1 ? "line was" : "lines were"} put back to your own words.`}
              {(check.skills_removed ?? []).length > 0 &&
                ` ${(check.skills_removed ?? []).length} skills not in your profile were left out.`}
            </p>
          )}
          {cv.can_undo && (
            <Button
              className="mt-4"
              size="sm"
              variant="secondary"
              icon={<RotateCcw className="size-3.5" />}
              loading={undo.isPending}
              disabled={busy}
              onClick={() =>
                undo.mutate(cv.version, {
                  onSuccess: () => {
                    onChanged();
                    toast.success("Undone");
                  },
                  onError: (error) => toast.error(error.message),
                })
              }
            >
              Undo this change
            </Button>
          )}
        </>
      )}
    </section>
  );
}
