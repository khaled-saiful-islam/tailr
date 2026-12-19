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
import { searchSummary } from "./summary";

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

/** What Tailr looks for, said back in one sentence, so you can check it at a glance. */
function Summary({
  settings,
  options,
}: {
  settings: CompleteSettings;
  options: Parameters<typeof searchSummary>[1];
}) {
  const summary = searchSummary(settings, options);
  if (!summary.roles)
    return <>Add a job title so Tailr knows what to look for.</>;
  return (
    <>
      Tailr looks for{" "}
      <span className="font-semibold text-ink">{summary.roles}</span> jobs{" "}
      {summary.where}, {summary.pay}. Changes save as you make them.
    </>
  );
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
      <div className="page-wrap pb-16 pt-8 lg:pt-10">
        <h1 className="type-title">Search settings</h1>
        <p role="alert" className="mt-4 text-pin">
          {editor.error.message}
        </p>
      </div>
    );
  if (!settings) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <Spinner className="size-7 text-ink-3" label="Loading your search" />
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
    <div className="page-wrap pb-16 pt-8 lg:pt-10">
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,48rem)_minmax(18rem,22rem)] lg:justify-between">
        <header className="min-w-0 lg:col-start-1 lg:row-start-1">
          <h1 className="type-title">Search settings</h1>
          <p className="mt-4 max-w-[44rem] text-[1.1875rem] leading-[1.45] text-ink-2">
            {editor.exists ? (
              <Summary settings={settings} options={options.data} />
            ) : (
              "We filled this in from your CV. Check the job titles and places, then save: Tailr starts searching right away."
            )}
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
                className="inline-flex min-h-11 items-center font-semibold underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
              >
                Back to my profile
              </Link>
            )}
          </div>
        </header>

        <div className="flex min-w-0 flex-col gap-12 lg:col-start-1 lg:row-start-2">
          <RolesSection settings={settings} set={set} />
          <WhereSection settings={settings} set={set} options={options.data} />
          <PaySection settings={settings} set={set} />
        </div>

        <aside className="min-w-0 lg:col-start-2 lg:row-span-4 lg:row-start-1">
          <div className="lg:sticky lg:top-6">
            <PreviewLine
              preview={editor.preview}
              scanning={editor.scanning}
              error={editor.previewError}
              freshness={settings.freshness_days}
              hasRoles={settings.roles.length > 0}
              outdated={editor.previewOutdated}
              onRescan={editor.scan}
            />
          </div>
        </aside>

        <div className="min-w-0 lg:col-start-1 lg:row-start-3">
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

        <div className="rule-dots-top flex min-w-0 flex-wrap items-center gap-x-6 gap-y-3 pt-6 lg:col-start-1 lg:row-start-4">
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
