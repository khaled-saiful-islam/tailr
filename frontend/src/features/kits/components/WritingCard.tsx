import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { cn } from "@/lib/cn";
import { useRegenerateKit, type Kit, type Language, type Tone } from "../api";
import { languageName, rewriteLabel, toneName } from "../options";
import { LanguageChoice, ToneChoice, ToneSample } from "./WritingChoices";

/**
 * How the application is written: one line saying the language and tone, with the two
 * choices folded behind "Change". Pick something else and Tailr writes it again; replacing
 * a finished application asks first, because edits are lost.
 */
export function WritingCard({ kit }: { kit: Kit }) {
  const [language, setLanguage] = useState<Language>(kit.language);
  const [tone, setTone] = useState<Tone>(kit.tone);
  const [confirming, setConfirming] = useState(false);
  const [open, setOpen] = useState(false);
  const regenerate = useRegenerateKit(kit.id);
  const writing = kit.status === "building";
  const failed = kit.status === "failed";
  const changed = language !== kit.language || tone !== kit.tone;
  const label = rewriteLabel(kit, { language, tone });
  const now = `${languageName(kit.language)}, ${toneName(kit.tone).toLowerCase()} tone`;

  const run = () =>
    regenerate.mutate(
      { language, tone },
      {
        onSuccess: () => setConfirming(false),
        onError: (error) => {
          setConfirming(false);
          toast.error(error.message);
        },
      },
    );
  const start = () => (kit.status === "ready" ? setConfirming(true) : run());
  // A failed try keeps the choices open, so trying again is one press away.
  const showChoices = open || failed;

  return (
    <section
      aria-labelledby="writing-heading"
      aria-busy={writing}
      className={cn(
        "rule-dots grid gap-x-10 gap-y-4 pb-5",
        showChoices && "lg:grid-cols-[15rem_minmax(0,1fr)]",
      )}
    >
      <div>
        <h2 id="writing-heading" className="text-[1.0625rem] font-bold">
          How it's written
        </h2>
        <p className="mt-1 text-[0.9375rem] text-ink-2" aria-live="polite">
          {writing ? "Writing it now in " : "Now: "}
          <strong className="font-semibold text-ink">{now}</strong>.{" "}
          {!failed && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls="writing-choices"
              onClick={() => setOpen((value) => !value)}
              className="font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
            >
              {open ? "Done" : "Change how it's written"}
            </button>
          )}
        </p>
      </div>

      {showChoices && (
        <div id="writing-choices" className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <LanguageChoice
              value={language}
              disabled={writing}
              onChange={setLanguage}
            />
            <ToneChoice value={tone} disabled={writing} onChange={setTone} />
            {kit.status === "ready" && !changed && (
              <Button
                size="sm"
                variant="ghost"
                icon={<RefreshCw className="size-3.5" />}
                onClick={start}
              >
                Write it again
              </Button>
            )}
          </div>
          <ToneSample tone={tone} />

          {!writing && (changed || failed) && (
            <div className="panel-pink flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
              <p className="min-w-[min(100%,16rem)] flex-1 text-[0.9375rem] text-ink-2">
                {changed
                  ? "Tailr writes a fresh CV, cover letter and answers. Edits you made to this version are replaced."
                  : "The last try didn't finish. Try again with these choices."}
              </p>
              <div className="flex flex-wrap gap-2">
                {changed && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setLanguage(kit.language);
                      setTone(kit.tone);
                    }}
                  >
                    Keep it as it is
                  </Button>
                )}
                <Button
                  size="sm"
                  icon={<RefreshCw className="size-3.5" />}
                  loading={regenerate.isPending}
                  onClick={start}
                >
                  {label}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <Dialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Write this application again?"
        description={`Tailr will write a fresh CV, cover letter and answers in ${languageName(language)}, with a ${toneName(tone).toLowerCase()} tone. Edits you made to this version will be replaced.`}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirming(false)}>
            Keep this version
          </Button>
          <Button loading={regenerate.isPending} onClick={run}>
            {label}
          </Button>
        </div>
      </Dialog>
    </section>
  );
}
