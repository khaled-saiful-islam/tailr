import { useId } from "react";
import { Select } from "@/components/ui/controls";
import { Spinner } from "@/components/ui/Spinner";
import { useProfessionGroups } from "../api";
import type { LearnSettings, ProfessionGroup } from "../types";
import { SettingRow } from "./SettingRow";

const NONE = "";

/** The fixed list, plus the person's own fields while it loads, so the picks always show. */
function choices(
  list: ProfessionGroup[] | undefined,
  own: ProfessionGroup[],
): ProfessionGroup[] {
  if (!list) return own;
  const known = new Set(list.map((g) => g.key));
  return [...list, ...own.filter((g) => !known.has(g.key))];
}

/**
 * At most two fields, in order: the field of the job they want first, their current field
 * second (for someone changing careers). The second can't repeat the first.
 */
export function GroupPicker({
  settings,
  value,
  onChange,
}: {
  settings: LearnSettings;
  value: string[];
  onChange: (keys: string[]) => void;
}) {
  const groups = useProfessionGroups(true);
  const wantId = useId();
  const nowId = useId();
  const options = choices(groups.data, settings.groups);
  const [want = NONE, now = NONE] = value;
  const loading = groups.isPending;

  const pick = (first: string, second: string) =>
    onChange(
      [first, second].filter(
        (key, index, keys) => key !== NONE && keys.indexOf(key) === index,
      ),
    );

  return (
    <SettingRow
      label="Your fields"
      hint={
        settings.groups_guessed
          ? "Tailr guessed these from your CV and search settings. Change them if they're wrong."
          : "Tailr picks news for the work you want first, and your current work second."
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={wantId} className="type-label">
            The work you want
          </label>
          <Select
            id={wantId}
            value={want}
            disabled={loading}
            onChange={(event) => pick(event.target.value, now)}
          >
            {want === NONE && <option value={NONE}>Choose a field</option>}
            {options.map((group) => (
              <option key={group.key} value={group.key}>
                {group.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={nowId} className="type-label">
            Your current work (optional)
          </label>
          <Select
            id={nowId}
            value={now}
            disabled={loading || want === NONE}
            onChange={(event) => pick(want, event.target.value)}
          >
            <option value={NONE}>Same as above</option>
            {options
              .filter((group) => group.key !== want)
              .map((group) => (
                <option key={group.key} value={group.key}>
                  {group.label}
                </option>
              ))}
          </Select>
        </div>
      </div>
      {loading && (
        <p className="mt-2 flex items-center gap-2 text-[0.875rem] text-ink-3">
          <Spinner className="size-4" label="Loading the list of fields" />
          Loading the list of fields
        </p>
      )}
      {groups.isError && (
        <p role="alert" className="mt-2 text-[0.875rem] text-pin">
          Couldn't load the list of fields. {groups.error.message}
        </p>
      )}
    </SettingRow>
  );
}
