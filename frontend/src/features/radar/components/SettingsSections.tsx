import { Slider, ToggleChips } from "@/components/ui/choice";
import { Switch } from "@/components/ui/controls";
import type { RadarOptions, WorkMode } from "../api";
import { WORK_MODE_LABEL, entries, formatRinggit } from "../labels";
import { Section, type SectionProps } from "./Section";

/** Anywhere in Malaysia or chosen places, and how you want to work. */
export function WhereSection({
  settings,
  set,
  options,
}: SectionProps & { options: RadarOptions | undefined }) {
  return (
    <Section
      id="where"
      title="Where"
      description="Tailr searches all of Malaysia, then keeps jobs in the places you pick."
    >
      <Switch
        label="Anywhere in Malaysia"
        checked={settings.anywhere}
        onCheckedChange={(anywhere) => set({ anywhere })}
      />
      {!settings.anywhere && (
        <div>
          <p className="type-label mt-5">Places</p>
          <p className="mb-3 text-[0.8125rem] text-ink-3">
            A state includes its cities: Selangor covers Petaling Jaya,
            Cyberjaya, Shah Alam and more.
          </p>
          <ToggleChips
            label="Places"
            options={(options?.places ?? []).map((p) => ({
              value: p.key,
              label: p.label,
            }))}
            value={settings.places}
            onChange={(places) => set({ places })}
          />
        </div>
      )}
      <p className="type-label mb-3 mt-6">Remote, hybrid or on-site</p>
      <ToggleChips<WorkMode>
        label="Remote, hybrid or on-site"
        options={entries(WORK_MODE_LABEL)}
        value={settings.work_modes}
        onChange={(work_modes) => work_modes.length && set({ work_modes })}
      />
      {!settings.anywhere && settings.work_modes.includes("remote") && (
        <p className="mt-3 text-[0.8125rem] text-ink-3">
          Remote jobs anywhere in Malaysia are always included.
        </p>
      )}
    </Section>
  );
}

/** The lowest monthly pay, and whether to keep ads that don't say. */
export function PaySection({ settings, set }: SectionProps) {
  return (
    <Section
      id="pay"
      title="Pay"
      description="Monthly salary in ringgit. Many Malaysian job ads don't show pay at all."
    >
      <Slider
        label="Lowest monthly salary"
        value={settings.salary_min ?? 0}
        min={0}
        max={30000}
        step={500}
        onChange={(value) => set({ salary_min: value || null })}
        format={(value) => formatRinggit(value || null)}
      />
      <div className="mt-6">
        <Switch
          label="Include jobs that don't show a salary"
          checked={settings.include_no_salary}
          onCheckedChange={(include_no_salary) => set({ include_no_salary })}
        />
      </div>
    </Section>
  );
}
