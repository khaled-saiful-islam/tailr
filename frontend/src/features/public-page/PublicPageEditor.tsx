import { ExternalLink } from "lucide-react";
import { Tabs } from "radix-ui";
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/choice";
import { Spinner } from "@/components/ui/Spinner";
import { MoreOptions } from "@/features/profile/components/MoreOptions";
import { ProfileHeader } from "@/features/profile/components/ProfileHeader";
import { ProfileTabs } from "@/features/profile/components/ProfileTabs";
import { SaveIndicator } from "@/features/profile/components/SaveIndicator";
import { PROFILE_PAGE } from "@/features/profile/layout";
import { isApiError } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { useVersionedAutosave } from "@/lib/useVersionedAutosave";
import {
  useInbox,
  usePagePreview,
  usePageSettings,
  useSavePage,
  type ImageOut,
  type PageSettingsOut,
} from "./api";
import { AboutPanel } from "./components/AboutPanel";
import { ProjectsPanel, SectionsPanel } from "./components/ContentPanels";
import { HighlightsPanel } from "./components/HighlightsPanel";
import { LivePreview } from "./components/LivePreview";
import { InboxPanel } from "./components/InboxPanel";
import { LookPanel } from "./components/LookPanel";
import { PublishPanel } from "./components/PublishPanel";
import {
  AwardsPanel,
  SitePanel,
  TestimonialsPanel,
} from "./components/RecognitionPanels";
import { ExpertisePanel, StoryPanel } from "./components/StoryPanels";
import { ViewsPanel } from "./components/ViewsPanel";
import {
  applyDraft,
  draftFrom,
  forSaving,
  portfolioOf,
  portfolioUpdater,
  type PageDraft,
} from "./draft";
import { useSuggestions } from "./useSuggestions";

/** Four tabs; the less-used parts of each sit under More options. */
const TABS = [
  { value: "publish", label: "Publish" },
  { value: "content", label: "Content" },
  { value: "design", label: "Design" },
  { value: "inbox", label: "Messages" },
] as const;

const PANELS = "flex flex-col gap-12 focus-visible:outline-none";

const STATUS_LABEL: Record<PageDraft["visibility"], string> = {
  off: "Not published",
  link: "Online, link only",
  public: "Online, public",
};

/** Errors that mean one choice can't be saved: undo that choice, keep the rest. */
function revert(
  code: string,
  saved: PageSettingsOut,
  draft: PageDraft,
): PageDraft {
  switch (code) {
    case "slug_taken":
    case "slug_invalid":
      return { ...draft, slug: saved.slug };
    case "profile_incomplete":
      return { ...draft, visibility: saved.visibility };
    case "image_not_found":
      return {
        ...draft,
        settings: {
          ...draft.settings,
          photo_id: saved.settings.photo_id,
          project_images: saved.settings.project_images,
        },
      };
    case "highlight_not_in_profile":
      return {
        ...draft,
        settings: { ...draft.settings, highlights: saved.settings.highlights },
      };
    default:
      return draft;
  }
}

/** /page: build and publish your public profile page, with a live preview. */
export function PublicPageEditor() {
  const settings = usePageSettings();
  const preview = usePagePreview();
  const save = useSavePage();
  const images = useRef(new Map<string, ImageOut>());
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [tab, setTab] = useState<string>("publish");
  // AI suggestions run in the background and live here, so switching tabs loses nothing.
  const suggestions = useSuggestions();
  const inbox = useInbox();

  const editor = useVersionedAutosave<PageSettingsOut, PageDraft>({
    data: settings.data,
    read: (saved) => ({ value: draftFrom(saved), version: saved.version }),
    save: ({ value, version }, callbacks) =>
      save.mutate(
        { version, ...forSaving(value) },
        {
          onSuccess: (saved) => callbacks.onSuccess(saved.version),
          onError: (error) => {
            callbacks.onError(error);
            if (
              isApiError(error) &&
              settings.data &&
              error.code !== "version_conflict"
            ) {
              toast.error(error.message);
              const saved = settings.data;
              editor.update((draft) => revert(error.code, saved, draft));
            }
          },
        },
      ),
    refetch: async () => (await settings.refetch()).data,
  });

  const draft = editor.value;
  const page = useMemo(
    () =>
      preview.data && draft
        ? applyDraft(preview.data, draft, images.current)
        : null,
    [preview.data, draft],
  );

  if (settings.isPending || (preview.isPending && !preview.isError)) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <Spinner className="size-7 text-ink-3" />
      </div>
    );
  }
  if (settings.isError) {
    return (
      <p className="px-5 py-16 text-center text-ink-2">
        {settings.error.message}
      </p>
    );
  }
  if (preview.isError) {
    return (
      <div className={PROFILE_PAGE}>
        <ProfileTabs />
        <div className="max-w-[36rem] py-16">
          <h1 className="type-title">Your website starts with your profile</h1>
          <p className="mt-3 text-ink-2">
            Fill in your profile first. Your website is made from it, so it's
            never out of date.
          </p>
          <Button asChild size="lg" className="mt-6">
            <Link to="/profile">Fill in my profile</Link>
          </Button>
        </div>
      </div>
    );
  }
  if (!draft || !page) return null;

  const saved = settings.data;
  const onImage = (image: ImageOut) => images.current.set(image.id, image);
  const update = editor.update;
  const projectImages = Object.keys(draft.settings.project_images ?? {}).length;
  const portfolio = portfolioOf(draft);
  const updatePortfolio = portfolioUpdater(update);
  const unread = inbox.data?.unread ?? 0;

  return (
    <div className={PROFILE_PAGE}>
      <ProfileHeader
        title="My website"
        lede="A personal website made from your profile: your story, your projects and a way to reach you. Changes save as you type."
        actions={
          <>
            <SaveIndicator
              status={editor.status}
              onRetry={editor.retry}
              onReload={() => void editor.reload()}
            />
            <span className="inline-flex items-center gap-2 text-[0.9375rem] font-semibold">
              <span
                className={cn(
                  "size-2.5 rounded-full",
                  saved.visibility === "off" ? "bg-ink-3" : "bg-fit-strong",
                )}
                aria-hidden
              />
              {STATUS_LABEL[saved.visibility]}
            </span>
            {saved.visibility !== "off" && (
              <Button size="lg" asChild>
                <a href={saved.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="size-4" aria-hidden />
                  Open my website
                </a>
              </Button>
            )}
          </>
        }
      />

      <div className="mt-8 lg:hidden">
        <Segmented
          label="Show"
          options={[
            { value: "edit", label: "Edit" },
            { value: "preview", label: "Preview" },
          ]}
          value={view}
          onChange={setView}
        />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:mt-10 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] xl:gap-14">
        <div className={cn("min-w-0", view === "preview" && "hidden lg:block")}>
          <Tabs.Root value={tab} onValueChange={setTab}>
            <Tabs.List
              aria-label="Website tools"
              className="mb-8 flex flex-wrap gap-x-5 border-b border-line"
            >
              {TABS.map((item) => (
                <Tabs.Trigger
                  key={item.value}
                  value={item.value}
                  className="relative -mb-px inline-flex h-11 items-center gap-1.5 border-b-2 border-transparent text-[0.9375rem] font-semibold text-ink-2 transition-colors hover:text-ink data-[state=active]:border-ink data-[state=active]:text-ink"
                >
                  {item.label}
                  {item.value === "inbox" && unread > 0 && (
                    <span className="type-figure grid h-5 min-w-5 place-items-center rounded-[4px] bg-pin px-1 text-[0.75rem] text-white">
                      {unread}
                    </span>
                  )}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
            <Tabs.Content value="publish" className={PANELS}>
              <PublishPanel draft={draft} saved={saved} update={update} />
              <ViewsPanel stats={saved.stats} />
            </Tabs.Content>
            <Tabs.Content value="content" className={PANELS}>
              <AboutPanel
                draft={draft}
                name={page.name}
                update={update}
                onImage={onImage}
              />
              <StoryPanel
                portfolio={portfolio}
                update={updatePortfolio}
                slot={suggestions.story}
              />
              <HighlightsPanel
                draft={draft}
                update={update}
                slot={suggestions.highlights}
              />
              <ProjectsPanel
                draft={draft}
                update={update}
                projects={preview.data?.projects ?? []}
                onImage={onImage}
                slot={suggestions.case_studies}
              />
              <MoreOptions hint="What you do, awards, what people say">
                <ExpertisePanel
                  portfolio={portfolio}
                  update={updatePortfolio}
                  slot={suggestions.expertise}
                />
                <AwardsPanel portfolio={portfolio} update={updatePortfolio} />
                <TestimonialsPanel
                  portfolio={portfolio}
                  update={updatePortfolio}
                />
              </MoreOptions>
            </Tabs.Content>
            <Tabs.Content value="design" className={PANELS}>
              <LookPanel
                draft={draft}
                update={update}
                projectImages={projectImages}
              />
              <MoreOptions hint="Pages, contact form, which sections show">
                <SitePanel portfolio={portfolio} update={updatePortfolio} />
                <SectionsPanel draft={draft} update={update} />
              </MoreOptions>
            </Tabs.Content>
            <Tabs.Content value="inbox" className="focus-visible:outline-none">
              <InboxPanel />
            </Tabs.Content>
          </Tabs.Root>
        </div>
        <div
          className={cn(
            "min-w-0 lg:sticky lg:top-8 lg:self-start",
            view === "edit" && "hidden lg:block",
          )}
        >
          <LivePreview page={page} />
        </div>
      </div>
    </div>
  );
}
