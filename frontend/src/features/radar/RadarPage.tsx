import { Search } from "lucide-react";
import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { Disclosure } from "@/features/brief/components/Disclosure";
import { SaveIndicator } from "@/features/profile/components/SaveIndicator";
import { useRadarOptions, type CompleteSettings } from "./api";
import {
  LeaveOutSection,
  LevelAndTypeSection,
  MustMentionSection,
  SourcesSection,
} from "./components/MoreSections";
import { PreviewLine } from "./components/PreviewLine";
import { RolesSection } from "./components/RolesSection";
import { PaySection, WhereSection } from "./components/SettingsSections";
import {
  DailyUpdateSection,
  MinimumMatchSection,
} from "./components/UpdateSections";
import { useRadarEditor } from "./hooks/useRadarEditor";
import { useSaveAndFind } from "./hooks/useSaveAndFind";

/** Sections folded under "More options"; a link to one (#minimum-match) opens the fold. */
const MORE_IDS = [
  "level",
  "must-mention",
  "leave-out",
  "daily-update",
  "minimum-match",
  "sources",
];

function formatNextUpdate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("en-MY", {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Scrolls to the section named in the address once the form is on the page. */
function useScrollToHash(hash: string, ready: boolean) {
  useEffect(() => {
    if (!ready || !hash) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById(hash.slice(1))?.scrollIntoView(),
    );
    return () => cancelAnimationFrame(frame);
  }, [hash, ready]);
}

/** Search settings: what Tailr looks for, with the rarely changed ones folded away. */
export function RadarPage() {
  const editor = useRadarEditor();
  const options = useRadarOptions();
  const saveAndFind = useSaveAndFind(editor);
  const { hash } = useLocation();
  const { settings } = editor;
  useScrollToHash(hash, Boolean(settings));

  if (editor.error)
    return (
      <p role="alert" className="p-10 text-pin">
        {editor.error.message}
      </p>
    );
  if (!settings) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <Spinner className="size-7 text-ink-3" />
      </div>
    );
  }

  const set = (patch: Partial<CompleteSettings>) =>
    editor.update((current) => ({ ...current, ...patch }));
  const findButton = (
    <Button
      icon={<Search className="size-4" />}
      onClick={saveAndFind.start}
      loading={saveAndFind.busy}
    >
      Save and find jobs
    </Button>
  );

  return (
    <div className="mx-auto w-full max-w-[80rem] px-5 pb-16 pt-8 sm:px-8 lg:px-10 xl:px-16 lg:pt-12">
      <div className="max-w-[48rem]">
        <header>
          <h1 className="type-title">Search settings</h1>
          <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-2">
            {editor.exists
              ? "What Tailr looks for on LinkedIn and JobStreet each morning. Changes save as you make them."
              : "We filled this in from your CV. Check the job titles and places, then save: Tailr starts searching right away."}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            {findButton}
            {editor.exists ? (
              <SaveIndicator
                status={editor.status}
                onRetry={editor.retry}
                onReload={() => void editor.reload()}
              />
            ) : (
              <Link
                to="/profile"
                className="font-semibold text-chalk underline-offset-4 hover:underline"
              >
                Back to my profile
              </Link>
            )}
          </div>
        </header>

        <div className="mt-12 flex flex-col gap-12">
          <RolesSection settings={settings} set={set} />
          <WhereSection settings={settings} set={set} options={options.data} />
          <PaySection settings={settings} set={set} />
          <PreviewLine
            preview={editor.preview}
            scanning={editor.scanning}
            error={editor.previewError}
            freshness={settings.freshness_days}
            hasRoles={settings.roles.length > 0}
            outdated={editor.previewOutdated}
            onRescan={editor.scan}
          />
          <Disclosure
            title="More options"
            summary="Level, words to require or leave out, search times, minimum match and job sites."
            defaultOpen={MORE_IDS.includes(hash.slice(1))}
            large
          >
            <div className="flex flex-col gap-8">
              <LevelAndTypeSection settings={settings} set={set} />
              <MustMentionSection settings={settings} set={set} />
              <LeaveOutSection settings={settings} set={set} />
              <DailyUpdateSection
                settings={settings}
                set={set}
                nextUpdate={formatNextUpdate(editor.radar?.next_brief_at)}
              />
              <MinimumMatchSection settings={settings} set={set} />
              <SourcesSection
                settings={settings}
                set={set}
                options={options.data}
              />
            </div>
          </Disclosure>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
          {findButton}
          <p className="min-w-[min(100%,18rem)] flex-1 text-[0.9375rem] text-ink-2">
            {editor.exists
              ? "Search now to see the results on your Jobs page."
              : "Tailr starts searching as soon as you save."}
          </p>
        </div>
      </div>
    </div>
  );
}
