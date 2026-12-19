import { Eye, FileUp, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useMemo } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { HeroFigure } from "../components/PageHero";
import { ProfileHeader } from "../components/ProfileHeader";
import { PROFILE_PAGE, TEXT_ACTION } from "../layout";
import { ResumePreview } from "../components/ResumePreview";
import { SaveIndicator } from "../components/SaveIndicator";
import { SetupNext } from "../components/SetupNext";
import {
  BasicsSection,
  SummarySection,
} from "../components/sections/BasicsSection";
import {
  ExperienceSection,
  ProjectsSection,
} from "../components/sections/ExperienceSection";
import {
  CertificationsSection,
  EducationSection,
  LanguagesSection,
} from "../components/sections/OtherSections";
import { SkillsSection } from "../components/sections/SkillsSection";
import { StrengthPanel } from "../components/StrengthPanel";
import { useProfileEditor } from "../hooks/useProfileEditor";
import { scrollToSection } from "../strength";
import type { BulletIssue, ProfileDoc } from "../types";

const SECTIONS: {
  id: string;
  label: string;
  count?: (doc: ProfileDoc) => number;
}[] = [
  { id: "basics", label: "About you" },
  { id: "summary", label: "Summary" },
  { id: "experience", label: "Experience", count: (d) => d.experiences.length },
  { id: "projects", label: "Projects", count: (d) => d.projects.length },
  { id: "education", label: "Education", count: (d) => d.education.length },
  { id: "skills", label: "Skills", count: (d) => d.skills.length },
  {
    id: "certifications",
    label: "Certifications",
    count: (d) => d.certifications.length,
  },
  { id: "languages", label: "Languages", count: (d) => d.languages.length },
];

export function ProfilePage() {
  const editor = useProfileEditor();
  const { doc, strength } = editor;

  const issues = useMemo(
    () =>
      new Map<string, BulletIssue[]>(
        (strength?.bullet_issues ?? []).map((i) => [i.bullet_id, i.issues]),
      ),
    [strength],
  );

  if (editor.error) {
    return (
      <p role="alert" className="page-wrap py-10 text-pink-deep">
        {editor.error.message}
      </p>
    );
  }
  if (!doc || !strength) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <Spinner className="size-7 text-ink-3" />
      </div>
    );
  }

  const isBlank = !editor.exists && doc.experiences.length === 0;
  const sectionProps = { doc, update: editor.update, issues };

  return (
    <div className={PROFILE_PAGE}>
      <ProfileHeader
        title="My profile"
        figure={
          <HeroFigure
            above="Your profile is"
            value={String(strength.score)}
            unit="%"
            below="complete"
          />
        }
        lede={
          isBlank
            ? "Have a CV? Upload it and Tailr fills in every section for you. No CV? Fill in what you can below: your name, the job you do or want and a few skills are enough to start."
            : "Everything Tailr knows about your work. Your CV, website and applications are made from it, and changes save as you type."
        }
        actions={
          <>
            {isBlank ? (
              <Button size="lg" icon={<FileUp className="size-4" />} asChild>
                <Link to="/profile/import">Upload your CV</Link>
              </Button>
            ) : (
              <>
                <PreviewDialog doc={doc} />
                <Link to="/profile/import" className={TEXT_ACTION}>
                  Upload a new CV
                </Link>
              </>
            )}
            <SaveIndicator
              status={editor.status}
              onRetry={editor.retry}
              onReload={() => void editor.reload()}
            />
          </>
        }
        aside={<StrengthPanel strength={strength} />}
      />
      <SetupNext />

      <div className="mt-12 grid gap-12 lg:mt-16 lg:grid-cols-[12.5rem_minmax(0,1fr)] lg:gap-14 xl:gap-20">
        <nav
          aria-label="Profile sections"
          className="hidden lg:sticky lg:top-8 lg:block lg:self-start"
        >
          <p className="rule-top type-heading text-[1.375rem]">On this page</p>
          <ul className="mt-2">
            {SECTIONS.map((section) => (
              <li key={section.id} className="rule-dots">
                <button
                  type="button"
                  onClick={() => scrollToSection(section.id)}
                  className="group flex min-h-10 w-full items-baseline justify-between gap-3 py-2 text-left text-[0.9375rem] font-semibold text-ink-2 hover:text-ink"
                >
                  <span className="decoration-pink decoration-2 underline-offset-[0.3em] group-hover:underline">
                    {section.label}
                  </span>
                  {section.count && (
                    <span className="type-figure text-[1.125rem] text-teal-deep">
                      {section.count(doc)}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex min-w-0 flex-col gap-16">
          <BasicsSection {...sectionProps} />
          <SummarySection {...sectionProps} />
          <ExperienceSection {...sectionProps} />
          <ProjectsSection {...sectionProps} />
          <EducationSection {...sectionProps} />
          <SkillsSection {...sectionProps} />
          <CertificationsSection {...sectionProps} />
          <LanguagesSection {...sectionProps} />
        </div>
      </div>
    </div>
  );
}

function PreviewDialog({ doc }: { doc: ProfileDoc }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button size="lg" icon={<Eye className="size-4" />}>
          Preview
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay data-[state=open]:animate-[tailr-fade_160ms_ease-out]" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[44rem] flex-col border-l-[1.5px] border-ink bg-canvas shadow-sheet focus:outline-none data-[state=open]:animate-[tailr-sheet-in_240ms_cubic-bezier(0.22,1,0.36,1)]">
          <div className="px-5 pt-4 sm:px-8">
            <div className="rule-top flex items-center justify-between gap-4">
              <Dialog.Title className="type-heading">Preview</Dialog.Title>
              <Dialog.Close
                className="-mr-2 grid size-11 place-items-center rounded-full text-ink-2 hover:bg-teal-tint hover:text-ink"
                aria-label="Close preview"
              >
                <X className="size-5" aria-hidden />
              </Dialog.Close>
            </div>
          </div>
          <Dialog.Description className="sr-only">
            How your profile looks as a one-column resume.
          </Dialog.Description>
          <div className="flex-1 overflow-y-auto p-5 sm:p-8">
            <ResumePreview doc={doc} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
