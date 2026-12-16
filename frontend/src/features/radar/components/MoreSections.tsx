import { Lock } from "lucide-react";
import { ChipInput, ToggleChips } from "@/components/ui/choice";
import { Switch } from "@/components/ui/controls";
import type { EmploymentType, RadarOptions, Seniority } from "../api";
import { EMPLOYMENT_LABEL, SENIORITY_LABEL, entries } from "../labels";
import { Section, type SectionProps } from "./Section";

/** Seniority and contract type: narrows the search, off by default. */
export function LevelAndTypeSection({ settings, set }: SectionProps) {
  return (
    <Section id="level" title="Level and job type" sub>
      <p className="type-label mb-3">Level</p>
      <ToggleChips<Seniority>
        label="Level"
        options={entries(SENIORITY_LABEL)}
        value={settings.seniority}
        onChange={(seniority) => set({ seniority })}
      />
      <p className="mt-2 text-[0.8125rem] text-ink-3">
        {settings.seniority.length === 0
          ? "Any level. Pick some to narrow it down."
          : "Job titles without a level count as mid-level."}
      </p>
      <p className="type-label mb-3 mt-6">Job type</p>
      <ToggleChips<EmploymentType>
        label="Job type"
        options={entries(EMPLOYMENT_LABEL)}
        value={settings.employment_types}
        onChange={(employment_types) =>
          employment_types.length && set({ employment_types })
        }
      />
    </Section>
  );
}

/** Keep only ads that name at least one of these words. */
export function MustMentionSection({ settings, set }: SectionProps) {
  return (
    <Section
      id="must-mention"
      title="Must mention"
      description="Only keep jobs whose ad mentions at least one of these. Leave empty to keep them all."
      sub
    >
      <ChipInput
        label="Words"
        value={settings.must_have}
        onChange={(must_have) => set({ must_have })}
        placeholder="Python, LLM"
        hint="Press Enter after each one."
      />
    </Section>
  );
}

export function LeaveOutSection({ settings, set }: SectionProps) {
  return (
    <Section
      id="leave-out"
      title="Leave out"
      description="Jobs that mention these words, or come from these companies, are skipped."
      sub
    >
      <div className="flex flex-col gap-5">
        <ChipInput
          label="Words"
          value={settings.exclude_keywords}
          onChange={(exclude_keywords) => set({ exclude_keywords })}
          placeholder="Sales, Night shift"
          hint="Press Enter after each one."
        />
        <ChipInput
          label="Companies"
          value={settings.exclude_companies}
          onChange={(exclude_companies) => set({ exclude_companies })}
          placeholder="Your current employer"
          max={50}
        />
      </div>
    </Section>
  );
}

export function SourcesSection({
  settings,
  set,
  options,
}: SectionProps & { options: RadarOptions | undefined }) {
  const toggle = (key: string, on: boolean) =>
    set({
      sources: on
        ? [...settings.sources, key]
        : settings.sources.filter((s) => s !== key),
    });
  return (
    <Section
      id="sources"
      title="Job sites"
      description="Where Tailr looks for jobs."
      sub
    >
      <ul className="flex flex-col gap-4">
        {(options?.sources ?? []).map((source) => (
          <li
            key={source.key}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"
          >
            {source.available ? (
              <Switch
                label={source.label}
                checked={settings.sources.includes(source.key)}
                onCheckedChange={(on) => toggle(source.key, on)}
              />
            ) : (
              <span className="flex items-center gap-2.5 text-ink-3">
                <span className="grid h-6 w-10 place-items-center rounded-full bg-surface-2">
                  <Lock className="size-3.5" aria-hidden />
                </span>
                {source.label}
              </span>
            )}
            {source.note && (
              <span className="text-[0.8125rem] text-ink-3">{source.note}</span>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
