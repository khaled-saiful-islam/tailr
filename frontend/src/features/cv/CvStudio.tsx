import { Download, PenLine, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Spinner } from "@/components/ui/Spinner";
import { ResumeEditor } from "@/features/kits/components/ResumeEditor";
import { ProfileHeader } from "@/features/profile/components/ProfileHeader";
import { ProfileTabs } from "@/features/profile/components/ProfileTabs";
import { SaveIndicator } from "@/features/profile/components/SaveIndicator";
import { PROFILE_PAGE, TEXT_ACTION } from "@/features/profile/layout";
import { useVersionedAutosave } from "@/lib/useVersionedAutosave";
import {
  documentUrl,
  useCv,
  useResetCv,
  useSaveCv,
  type Cv,
  useAddCvProject,
} from "./api";
import { AddProjectButton } from "@/features/profile/components/AddProjectButton";
import { AiPanel } from "./components/AiPanel";
import {
  ColourPicker,
  DesignRow,
  LayoutOptions,
} from "./components/DesignPanel";
import { LiveDocument } from "./components/LiveDocument";
import { SharePanel } from "./components/SharePanel";

type Draft = Pick<
  Cv,
  "template" | "accent" | "options" | "content" | "visibility"
>;

/** The dialogs the page can open: one at a time. */
type Sheet = "ai" | "words" | "layout" | "share";

function draftFrom(cv: Cv): Draft {
  return {
    template: cv.template,
    accent: cv.accent,
    options: cv.options,
    content: cv.content,
    visibility: cv.visibility,
  };
}

/** A short fingerprint, so thumbnails redraw only when the words or photo change. */
function fingerprint(text: string): string {
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1)
    hash = (hash * 33) ^ text.charCodeAt(i);
  return (hash >>> 0).toString(36);
}

/**
 * /profile/cv: one screen. The CV leads, large, with the six designs in a row above it.
 * Download is the main action; sharing, AI edits, the words and layout open in dialogs.
 */
export function CvStudio() {
  const cv = useCv();
  const save = useSaveCv();
  const reset = useResetCv();
  const addProject = useAddCvProject();
  const [sheet, setSheet] = useState<Sheet | null>(null);

  const editor = useVersionedAutosave<Cv, Draft>({
    data: cv.data,
    read: (saved) => ({ value: draftFrom(saved), version: saved.version }),
    save: ({ value, version }, callbacks) =>
      save.mutate(
        { version, ...value },
        {
          onSuccess: (saved) => callbacks.onSuccess(saved.version),
          onError: (error) => {
            callbacks.onError(error);
            toast.error(error.message);
          },
        },
      ),
    refetch: async () => (await cv.refetch()).data,
  });

  // A background AI edit finished: load the new words.
  const status = cv.data?.status;
  const lastStatus = useRef(status);
  const { reload } = editor;
  useEffect(() => {
    if (lastStatus.current === "working" && status !== "working") void reload();
    lastStatus.current = status;
  }, [status, reload]);

  const draft = editor.value;
  const stamp = useMemo(
    () =>
      cv.data
        ? fingerprint(
            JSON.stringify([
              cv.data.content,
              cv.data.options.photo_id,
              cv.data.options.language,
              cv.data.options.density,
            ]),
          )
        : "0",
    [cv.data],
  );

  if (cv.isPending) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <Spinner className="size-7 text-ink-3" />
      </div>
    );
  }
  if (cv.isError) {
    return (
      <div className={PROFILE_PAGE}>
        <ProfileTabs />
        <div className="max-w-[36rem] py-16">
          <h1 className="type-title">Your CV starts with your profile</h1>
          <p className="mt-3 text-ink-2">{cv.error.message}</p>
          <Button asChild size="lg" className="mt-6">
            <Link to="/profile">Fill in my profile</Link>
          </Button>
        </div>
      </div>
    );
  }
  if (!draft) return null;

  const saved = cv.data;
  const busy = editor.status === "pending" || editor.status === "saving";
  const working = saved.status === "working";
  const update = editor.update;
  const close = (open: boolean) => !open && setSheet(null);

  return (
    <div className={PROFILE_PAGE}>
      <ProfileHeader
        title="My CV"
        lede="Your profile as a CV, in the design you choose. Changes save as you type."
        actions={
          <>
            <SaveIndicator
              status={editor.status}
              onRetry={editor.retry}
              onReload={() => void editor.reload()}
            />
            {busy ? (
              <Button size="lg" loading>
                Download PDF
              </Button>
            ) : (
              <Button size="lg" asChild>
                <a href="/api/v1/cv/cv.pdf" download>
                  <Download className="size-4" aria-hidden />
                  Download PDF
                </a>
              </Button>
            )}
            <button
              type="button"
              className={TEXT_ACTION}
              onClick={() => setSheet("share")}
            >
              {saved.visibility === "off" ? "Share a link" : "Shared by link"}
            </button>
          </>
        }
      />

      {saved.stale && (
        <div
          role="status"
          className="panel-pink mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4"
        >
          <p className="min-w-[min(100%,18rem)] flex-1 text-[0.9375rem]">
            <span className="font-semibold">
              Your profile changed since this CV was written.
            </span>{" "}
            Start again from your profile to bring it in. Your design stays;
            changes to the words are replaced.
          </p>
          <Button
            size="sm"
            variant="secondary"
            icon={<RefreshCw className="size-3.5" />}
            loading={reset.isPending}
            disabled={busy || working}
            onClick={() =>
              reset.mutate(saved.version, {
                onSuccess: () => void editor.reload(),
                onError: (error) => toast.error(error.message),
              })
            }
          >
            Start again from my profile
          </Button>
        </div>
      )}

      <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_16.5rem] xl:gap-x-12">
        <div className="min-w-0 xl:col-start-1">
          <DesignRow
            template={draft.template}
            accent={draft.accent}
            stamp={stamp}
            onTemplate={(template) => update((d) => ({ ...d, template }))}
          />
        </div>

        <aside
          aria-label="CV tools"
          className="flex flex-col gap-6 xl:sticky xl:top-8 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:self-start xl:pt-1"
        >
          <ColourPicker
            accent={draft.accent}
            onAccent={(accent) => update((d) => ({ ...d, accent }))}
          />
          <div className="flex flex-wrap gap-3 xl:flex-col">
            <Button
              variant="secondary"
              icon={<PenLine className="size-4" />}
              onClick={() => setSheet("ai")}
              className="xl:w-full xl:justify-start"
            >
              Improve with AI
            </Button>
            <Button
              variant="secondary"
              icon={<PenLine className="size-4" />}
              onClick={() => setSheet("words")}
              className="xl:w-full xl:justify-start"
            >
              Edit words
            </Button>
            <AddProjectButton
              className="xl:w-full xl:justify-start"
              onAdd={async (project) => {
                // Words still waiting to be saved go first, so none are lost and the
                // project lands on top of them; the answer is loaded as it comes back.
                const version = await editor.whenSaved();
                editor.replace(
                  await addProject.mutateAsync({ version, project }),
                );
                toast.success(`${project.name} is on your CV and profile.`);
              }}
            />
            <button
              type="button"
              onClick={() => setSheet("layout")}
              className={`${TEXT_ACTION} h-11 xl:h-auto xl:pt-1`}
            >
              More options
            </button>
          </div>
          {working && (
            <p
              role="status"
              className="flex items-center gap-2 text-[0.9375rem] text-ink-2"
            >
              <Spinner className="size-4 shrink-0" />
              Tailr is editing your CV.
            </p>
          )}
        </aside>

        <div className="min-w-0 xl:col-start-1">
          <LiveDocument
            src={documentUrl(saved.version)}
            paper={saved.options.paper ?? "A4"}
            title="Your CV"
          />
        </div>
      </div>

      <Dialog
        open={sheet === "ai"}
        onOpenChange={close}
        title="Improve with AI"
        description="Tailr rewrites your CV using only what's in your profile, then checks every line against it. Anything that goes too far goes back to your own words."
        className="max-w-[38rem]"
      >
        <AiPanel
          cv={saved}
          busy={busy}
          onChanged={() => void editor.reload()}
        />
      </Dialog>

      <Dialog
        open={sheet === "words"}
        onOpenChange={close}
        title="Edit words"
        description={
          <>
            Changes here are for this CV only, and save as you type. To change
            your facts everywhere, edit{" "}
            <Link
              to="/profile"
              className="font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.25em] hover:decoration-teal"
            >
              My profile
            </Link>
            .
          </>
        }
        className="max-w-[48rem]"
      >
        {working ? (
          <p className="text-ink-2">
            The AI is editing your words. You can edit again in a moment.
          </p>
        ) : (
          <ResumeEditor
            resume={draft.content}
            onChange={(recipe) =>
              update((d) => ({ ...d, content: recipe(d.content) }))
            }
            facts={saved.facts}
            sections={saved.sections}
          />
        )}
      </Dialog>

      <Dialog
        open={sheet === "layout"}
        onOpenChange={close}
        title="More options"
        description="Photo, spacing, paper, contact details and which sections print."
        className="max-w-[40rem]"
      >
        <LayoutOptions
          options={draft.options}
          setOptions={(changes) =>
            update((d) => ({ ...d, options: { ...d.options, ...changes } }))
          }
        />
      </Dialog>

      <Dialog
        open={sheet === "share"}
        onOpenChange={close}
        title="Share a link"
        description="Send a link instead of an attachment. Your phone number never appears on a shared CV."
      >
        <SharePanel
          cv={saved}
          visibility={draft.visibility}
          onVisibility={(visibility) => update((d) => ({ ...d, visibility }))}
        />
      </Dialog>
    </div>
  );
}
