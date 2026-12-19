import { Check } from "lucide-react";
import { Tabs } from "radix-ui";
import { useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { cn } from "@/lib/cn";
import { copyText } from "@/lib/clipboard";
import { useVersionedAutosave } from "@/lib/useVersionedAutosave";
import { SaveIndicator } from "@/features/profile/components/SaveIndicator";
import {
  documentUrl,
  useSaveKit,
  type CoverLetter,
  type Kit,
  type TailoredResume,
} from "../api";
import { letterAsText } from "../edit";
import { InterviewPrep } from "../interview/InterviewPrep";
import { useKitProgress } from "../progress";
import { isApplied } from "../status";
import { ApplySteps, type DocumentTab } from "./ApplySteps";
import { DocumentFrame } from "./DocumentFrame";
import {
  CopyTextButton,
  DocumentPanel,
  DownloadButton,
} from "./DocumentPanels";
import { AnswersPanel } from "./ExtrasPanels";
import { LetterEditor } from "./LetterEditor";
import { ResumeEditor } from "./ResumeEditor";
import { TrustStrip } from "./TrustStrip";
import { WritingCard } from "./WritingCard";

interface Draft {
  resume: TailoredResume;
  cover_letter: CoverLetter;
}

const TABS = [
  { value: "resume", label: "CV" },
  { value: "letter", label: "Cover letter" },
  { value: "answers", label: "Form answers" },
  { value: "interview", label: "Interview prep" },
] as const;

type TabValue = (typeof TABS)[number]["value"];
const isTab = (value: string | null): value is TabValue =>
  TABS.some((item) => item.value === value);

/** One tab's content. Only the tab itself moves; the content shows at once. */
function Pane({ children }: { children: ReactNode }) {
  return <div>{children}</div>;
}

/** A prepared application: the steps to apply, how it's written, then each document. */
export function KitWorkspace({
  kit,
  reload,
}: {
  kit: Kit;
  reload: () => Promise<Kit | undefined>;
}) {
  const save = useSaveKit(kit.id);
  const editor = useVersionedAutosave<Kit, Draft>({
    data: kit,
    read: (k) => ({
      value: { resume: k.resume!, cover_letter: k.cover_letter! },
      version: k.version,
    }),
    save: ({ value, version }, callbacks) =>
      save.mutate(
        { version, resume: value.resume, cover_letter: value.cover_letter },
        {
          onSuccess: (saved) => callbacks.onSuccess(saved.version),
          onError: callbacks.onError,
        },
      ),
    refetch: reload,
  });
  const { progress, mark } = useKitProgress(kit.id);
  // `?tab=interview` (from an interview reminder) opens straight on that tab.
  const [params, setParams] = useSearchParams();
  const linked = params.get("tab");
  const [tab, setTabState] = useState<string>(
    isTab(linked) ? linked : "resume",
  );
  const setTab = (next: string) => {
    setTabState(next);
    if (isTab(next)) setParams({ tab: next }, { replace: true });
  };
  useEffect(() => {
    if (!isTab(linked) || linked === "resume") return;
    document
      .getElementById("application-tabs")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    // Only on arrival: later tab changes come from the person.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const draft = editor.value;
  if (!draft) return null;
  const busy = editor.status === "pending" || editor.status === "saving";
  const applied = isApplied(kit);
  const ticked: Record<string, boolean> = {
    resume: progress.cv || applied,
    letter: progress.letter || applied,
  };
  const status = (
    <SaveIndicator
      status={editor.status}
      onRetry={editor.retry}
      onReload={() => void editor.reload()}
    />
  );
  const open = (next: DocumentTab) => {
    setTab(next);
    document
      .getElementById("application-tabs")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const copyLetter = () => {
    mark("letter");
    void copyText(
      letterAsText(draft.cover_letter, kit.candidate_name ?? ""),
      "Cover letter",
    );
  };

  return (
    <div className="mt-12 flex flex-col gap-12">
      <ApplySteps
        kit={kit}
        progress={progress}
        onOpen={open}
        onSite={() => mark("site")}
      />
      <div>
        <WritingCard
          key={`${kit.language}-${kit.tone}-${kit.status}`}
          kit={kit}
        />
        <TrustStrip kit={kit} />
      </div>

      <Tabs.Root
        id="application-tabs"
        value={tab}
        onValueChange={setTab}
        className="scroll-mt-24 lg:scroll-mt-6"
      >
        {/* The documents, set like the masthead: the open one on the hand-cut pink block,
            all of them over a teal rule. */}
        <Tabs.List
          aria-label="Your application"
          className="relative flex flex-wrap items-center gap-x-1 gap-y-1 pb-2 after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-teal after:[filter:url(#speckle)]"
        >
          {TABS.map((item) => {
            const active = tab === item.value;
            return (
              <Tabs.Trigger
                key={item.value}
                value={item.value}
                className={cn(
                  "relative flex min-h-11 items-center gap-1.5 rounded-[3px] px-3 text-[0.9375rem] font-semibold transition-colors sm:px-4",
                  active
                    ? "pink-block"
                    : "text-ink-2 hover:bg-teal-tint hover:text-ink",
                )}
              >
                {item.label}
                {ticked[item.value] && (
                  <>
                    <Check
                      aria-hidden
                      className={cn("size-4", !active && "text-teal-deep")}
                      strokeWidth={3}
                    />
                    <span className="sr-only">, done</span>
                  </>
                )}
              </Tabs.Trigger>
            );
          })}
        </Tabs.List>

        <Tabs.Content
          value="resume"
          className="mt-8 focus-visible:outline-none"
        >
          <Pane>
            <DocumentPanel
              title="Your CV for this job"
              status={status}
              actions={
                <DownloadButton
                  busy={busy}
                  href={documentUrl(kit.id, "resume", "pdf")}
                  primary
                  onDownload={() => mark("cv")}
                >
                  Download CV (PDF)
                </DownloadButton>
              }
              editor={
                <ResumeEditor
                  resume={draft.resume}
                  onChange={(recipe) =>
                    editor.update((d) => ({ ...d, resume: recipe(d.resume) }))
                  }
                  facts={kit.facts}
                  sections={kit.sections}
                />
              }
              preview={
                <DocumentFrame
                  src={documentUrl(kit.id, "resume", "html", kit.version)}
                  title="CV preview"
                />
              }
            />
          </Pane>
        </Tabs.Content>
        <Tabs.Content
          value="letter"
          className="mt-8 focus-visible:outline-none"
        >
          <Pane>
            <DocumentPanel
              title="Your cover letter"
              status={status}
              actions={
                <>
                  <CopyTextButton onCopy={copyLetter} />
                  <DownloadButton
                    busy={busy}
                    href={documentUrl(kit.id, "letter", "pdf")}
                    primary
                    onDownload={() => mark("letter")}
                  >
                    Download PDF
                  </DownloadButton>
                </>
              }
              editor={
                <LetterEditor
                  letter={draft.cover_letter}
                  onChange={(recipe) =>
                    editor.update((d) => ({
                      ...d,
                      cover_letter: recipe(d.cover_letter),
                    }))
                  }
                />
              }
              preview={
                <DocumentFrame
                  src={documentUrl(kit.id, "letter", "html", kit.version)}
                  title="Cover letter preview"
                />
              }
            />
          </Pane>
        </Tabs.Content>
        <Tabs.Content
          value="answers"
          className="mt-8 focus-visible:outline-none"
        >
          <Pane>{kit.extras && <AnswersPanel extras={kit.extras} />}</Pane>
        </Tabs.Content>
        <Tabs.Content
          value="interview"
          className="mt-8 focus-visible:outline-none"
        >
          <Pane>
            {kit.extras && (
              <InterviewPrep
                kitId={kit.id}
                extras={kit.extras}
                facts={kit.facts}
              />
            )}
          </Pane>
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
