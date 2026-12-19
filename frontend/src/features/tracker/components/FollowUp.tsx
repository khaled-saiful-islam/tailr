import { Copy, Mail, MailCheck, PenLine } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { copyText } from "@/lib/clipboard";
import {
  followUpDue,
  useDraftFollowUp,
  useFollowedUp,
  type ApplicationDetail,
} from "../api";
import { dayLabel } from "../dates";

function mailto(app: ApplicationDetail): string {
  const draft = app.follow_up_draft!;
  const query = new URLSearchParams({
    subject: draft.subject,
    body: draft.body,
  })
    .toString()
    .replace(/\+/g, "%20");
  return `mailto:${app.contact_email ?? ""}?${query}`;
}

/** The note is written on the server; the page stays usable meanwhile. */
function Writing() {
  return (
    <p className="mt-4 flex items-start gap-2.5 text-[0.9375rem]">
      <Spinner
        className="mt-0.5 size-4 shrink-0 text-teal-deep"
        label="Working"
      />
      <span>
        <span className="font-semibold">Writing a short note…</span>{" "}
        <span className="text-ink-2">
          About 15 seconds. You can keep going; it will show up here, and we'll
          let you know when it's ready.
        </span>
      </span>
    </p>
  );
}

/** A week after applying: a short, truthful note, ready to copy or send. */
export function FollowUp({ app }: { app: ApplicationDetail }) {
  const draft = useDraftFollowUp(app.id, (message) => toast.error(message));
  const done = useFollowedUp();
  const due = followUpDue(app);
  const text = app.follow_up_draft;

  if (app.followed_up_at) {
    return (
      <p className="flex items-start gap-2.5 text-[0.9375rem]">
        <MailCheck
          className="mt-0.5 size-4 shrink-0 text-teal-deep"
          aria-hidden
        />
        You followed up on {dayLabel(app.followed_up_at)}. If nothing comes back
        in a week or two, it's fine to put your energy elsewhere.
      </p>
    );
  }

  const write = () => draft.run();
  const markDone = () =>
    done.mutate(app.id, {
      onSuccess: () => toast.success("Nice. Noted that you followed up."),
      onError: (error) => toast.error(error.message),
    });

  if (!text)
    return (
      <div>
        {draft.running && <Writing />}
        <div className="mt-1 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={due ? "primary" : "secondary"}
            icon={<PenLine className="size-3.5" />}
            loading={draft.running}
            onClick={write}
          >
            {draft.running
              ? "Writing…"
              : due
                ? "Draft a follow-up"
                : "Draft one now"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            loading={done.isPending}
            onClick={() =>
              done.mutate(app.id, {
                onError: (error) => toast.error(error.message),
              })
            }
          >
            I already followed up
          </Button>
        </div>
      </div>
    );

  return (
    <div>
      {/* Tailr's note: words Tailr wrote, on a pale teal slip inside a dashed edge. */}
      <article
        aria-label="Your follow-up note"
        className="chalk-mark max-w-[42rem] !px-5 !py-4 text-[0.9375rem]"
      >
        <p className="font-semibold">{text.subject}</p>
        <p className="mt-2 whitespace-pre-line leading-relaxed">{text.body}</p>
      </article>
      <p className="mt-2 flex items-center gap-1.5 text-[0.8125rem] text-ink-2">
        <PenLine className="size-3.5 shrink-0 text-teal-deep" aria-hidden />
        Written only from your profile and your application. Read it before you
        send it.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" loading={done.isPending} onClick={markDone}>
          I've sent it
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon={<Copy className="size-3.5" />}
          onClick={() =>
            void copyText(`${text.subject}\n\n${text.body}`, "Follow-up")
          }
        >
          Copy
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon={<Mail className="size-3.5" />}
          asChild
        >
          <a href={mailto(app)}>Open in email</a>
        </Button>
        <Button
          size="sm"
          variant="ghost"
          loading={draft.running}
          onClick={write}
        >
          {draft.running ? "Writing…" : "Draft again"}
        </Button>
      </div>
      {draft.running && <Writing />}
    </div>
  );
}
