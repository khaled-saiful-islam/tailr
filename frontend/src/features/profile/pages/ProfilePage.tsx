import { Eye, FileUp, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useMemo } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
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
    return <p className="p-10 text-pin">{editor.error.message}</p>;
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
        lede={
          isBlank
            ? "Have a CV? Upload it and Tailr fills in every section for you. No CV? Fill in what you can below: your name, the job you do or want and a few skills are enough to start."
            : "Everything Tailr knows about your work. Your CV, website and applications are made from it, and changes save as you type."
        }
        actions={
          <>
            <SaveIndicator
              status={editor.status}
              onRetry={editor.retry}
              onReload={() => void editor.reload()}
            />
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
          </>
        }
      />
      <SetupNext />

      <div className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-14 xl:gap-20">
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <StrengthPanel strength={strength} />
          <nav aria-label="Profile sections" className="mt-8 hidden lg:block">
            <p className="type-label text-ink-3">On this page</p>
            <ul className="mt-2 border-t border-line">
              {SECTIONS.map((section) => (
                <li key={section.id} className="border-b border-line">
                  <button
                    type="button"
                    onClick={() => scrollToSection(section.id)}
                    className="flex w-full items-baseline justify-between py-2 text-left text-[0.9375rem] text-ink-2 transition-colors hover:text-ink hover:underline"
                  >
                    {section.label}
                    {section.count && (
                      <span className="type-figure text-[0.875rem] text-ink-3">
                        {section.count(doc)}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <div className="flex min-w-0 flex-col gap-14">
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
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay backdrop-blur-[2px]" />
        <Dialog.Content className="fixed inset-y-0 right-0 bg-canvas z-50 flex w-full max-w-[44rem] flex-col border-l border-line shadow-sheet focus:outline-none">
          <div className="flex items-center justify-between border-b border-line bg-surface px-5 py-3">
            <Dialog.Title className="type-heading">Preview</Dialog.Title>
            <Dialog.Close
              className="grid size-9 place-items-center rounded-[9px] text-ink-3 hover:bg-surface-2 hover:text-ink"
              aria-label="Close preview"
            >
              <X className="size-5" />
            </Dialog.Close>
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
