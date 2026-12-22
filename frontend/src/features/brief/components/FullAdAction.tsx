import { ArrowUpRight, ClipboardPaste } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Spinner } from "@/components/ui/Spinner";
import { isWholeAd } from "@/features/kits/adText";
import { AdTextField } from "@/features/kits/components/AdTextField";
import { useResumableTask } from "@/features/tasks/useResumableTask";
import { sendFullAd, type MatchDetail } from "../api";
import { sourceLabel } from "../format";

/**
 * The next step for a job Tailr only has the start of: open the full ad, paste it here, and
 * get a real match. Preparing an application comes after that, so it's never a guess.
 */
export function FullAdAction({ detail }: { detail: MatchDetail }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const site = sourceLabel(detail.job.source);
  const work = useResumableTask(
    "job.full_ad",
    (ad: string) => sendFullAd(detail.id, ad),
    { belongs: (task) => task.link === `/jobs/${detail.id}` },
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    work.run(text.trim());
    setOpen(false);
  };

  if (work.running) {
    return (
      <p className="panel-teal flex items-start gap-2.5 px-4 py-3.5 text-[0.9375rem]">
        <Spinner className="mt-0.5 size-4 shrink-0" label="Working" />
        Reading the full ad. It takes about 15 seconds, then your new match
        shows here.
      </p>
    );
  }

  return (
    <section aria-labelledby="short-ad" className="panel-teal px-4 py-4">
      <h2 id="short-ad" className="font-semibold">
        This is only the start of the ad
      </h2>
      <p className="mt-1.5 text-[0.9375rem] text-ink-2">
        {site} doesn't give Tailr the rest, so this match is a rough guess.
        Paste the full ad to get your real match and prepare your application.
      </p>
      <div className="mt-4 flex flex-col gap-2.5">
        <Button asChild variant="secondary" className="w-full">
          <a href={detail.job.url} target="_blank" rel="noopener noreferrer">
            Open the full ad on {site}
            <ArrowUpRight className="size-4" aria-hidden />
          </a>
        </Button>
        <Button
          variant="tape"
          className="w-full"
          icon={<ClipboardPaste className="size-4" />}
          onClick={() => setOpen(true)}
        >
          Paste the full ad
        </Button>
      </div>
      {work.error && (
        <p
          role="alert"
          className="panel-pink mt-3 px-3.5 py-2.5 text-[0.875rem]"
        >
          {work.error}
        </p>
      )}
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Paste the full ad"
        description={`${detail.job.title}, ${detail.job.company}. Copy the whole ad from ${site} and paste it here. Only you will see it.`}
      >
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          <AdTextField
            id="full-ad-text"
            label="The full job ad"
            value={text}
            onChange={setText}
          />
          <div className="flex justify-end">
            <Button type="submit" disabled={!isWholeAd(text)}>
              Get my real match
            </Button>
          </div>
        </form>
      </Dialog>
    </section>
  );
}
