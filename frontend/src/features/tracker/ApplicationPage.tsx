import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import {
  useApplication,
  useRemoveApplication,
  type ApplicationDetail,
} from "./api";
import { DetailsForm } from "./components/DetailsForm";
import { Disclosure } from "./components/detail/Disclosure";
import {
  AboutJob,
  BackToBoard,
  JobHeader,
} from "./components/detail/JobHeader";
import { NowCard } from "./components/detail/NowCard";
import { History } from "./components/History";
import { isSending, type Stage } from "./stages";
import { useFieldSave, type SaveState } from "./useFieldSave";
import { useMove } from "./useMove";

const SAVE_TEXT: Record<SaveState, string> = {
  idle: "",
  saving: "Saving",
  saved: "Saved",
  error: "Not saved",
};

function Remove({ app }: { app: ApplicationDetail }) {
  const [sure, setSure] = useState(false);
  const remove = useRemoveApplication();
  const navigate = useNavigate();
  if (!sure)
    return (
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3"
        icon={<Trash2 className="size-3.5" />}
        onClick={() => setSure(true)}
      >
        Remove from Applications
      </Button>
    );
  return (
    <div className="flex flex-wrap items-center gap-2" role="alert">
      <span className="text-[0.875rem]">Remove it, with its notes?</span>
      <Button
        variant="danger"
        size="sm"
        loading={remove.isPending}
        onClick={() =>
          remove.mutate(app.id, {
            onSuccess: () => {
              toast("Removed from Applications.");
              navigate("/applications");
            },
            onError: (error) => toast.error(error.message),
          })
        }
      >
        Remove
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setSure(false)}>
        Keep it
      </Button>
    </div>
  );
}

/** Notes and contact matter once it's sent; before that they wait, folded away. */
function hasDetails(app: ApplicationDetail): boolean {
  return Boolean(app.notes || app.contact_name || app.contact_email);
}

function Loaded({ app }: { app: ApplicationDetail }) {
  const move = useMove();
  const { save, state } = useFieldSave(app.id);
  // Marked sent on this page: the stamp lands beside the title.
  const [landed, setLanded] = useState(false);
  const early = app.stage === "saved" || app.stage === "preparing";
  const onMove = (stage: Stage) => {
    if (isSending(app.stage, stage)) setLanded(true);
    move(app, stage);
  };

  return (
    <div className="page-wrap pb-16 pt-6 lg:pt-10">
      <BackToBoard />
      {/* Phones: the job, what to do now, then the facts. From 1024px the facts sit on a
          ticket beside the job, the way Home and Daily Read set theirs. */}
      <div className="mt-5 grid items-start gap-x-14 gap-y-12 [grid-template-areas:'head'_'main'_'about'] lg:grid-cols-[minmax(0,1fr)_20rem] lg:[grid-template-areas:'head_about'_'main_.']">
        <JobHeader
          app={app}
          onMove={onMove}
          landed={landed}
          className="[grid-area:head]"
        />
        <aside className="[grid-area:about] lg:mt-2">
          <AboutJob app={app} />
        </aside>
        <div className="min-w-0 [grid-area:main] lg:pt-2">
          <NowCard app={app} onMove={onMove} save={save} />
          <div className="rule-top mt-14 !pt-0">
            <Disclosure
              title="Notes and contact"
              summary={
                early
                  ? "Optional. Useful once you've applied."
                  : "Who you're talking to, and anything worth remembering."
              }
              defaultOpen={!early && hasDetails(app)}
            >
              <DetailsForm
                app={app}
                save={save}
                withNextStep={app.stage === "applied" || app.stage === "offer"}
              />
            </Disclosure>
            {app.events.length > 0 && (
              <Disclosure
                title="History"
                summary={`${app.events.length} ${app.events.length === 1 ? "update" : "updates"}, newest first.`}
              >
                <History events={app.events} />
              </Disclosure>
            )}
          </div>
          <p
            className="mt-2 min-h-5 text-[0.8125rem] text-ink-2"
            aria-live="polite"
          >
            {SAVE_TEXT[state]}
          </p>
          {!early && (
            <div className="mt-6">
              <Remove app={app} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** One application, on its own page: what it is, where it stands, and what to do now. */
export function ApplicationPage() {
  const { applicationId = "" } = useParams();
  const query = useApplication(applicationId);
  if (query.isPending)
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <Spinner className="size-7 text-ink-3" />
      </div>
    );
  if (query.isError)
    return (
      <div className="page-wrap py-16">
        <h1 className="type-title max-w-[40rem]">
          We couldn't open that application
        </h1>
        <p className="mt-4 text-ink-2">{query.error.message}</p>
        <Button asChild variant="secondary" className="mt-6">
          <Link to="/applications">Back to Applications</Link>
        </Button>
      </div>
    );
  return <Loaded key={query.data.id} app={query.data} />;
}
