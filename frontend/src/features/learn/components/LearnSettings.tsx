import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { ChipInput, Segmented } from "@/components/ui/choice";
import { useUpdateLearnSettings } from "../api";
import type { Depth, Language, LearnSettings } from "../types";
import { DEPTH_WORDS, LANGUAGE_WORDS } from "../words";
import { GroupPicker } from "./GroupPicker";
import { SettingRow as Row } from "./SettingRow";

const TOPIC_MAX = 20;
const TOPIC_LENGTH = 40;

const DEPTHS = (Object.keys(DEPTH_WORDS) as Depth[]).map((value) => ({
  value,
  label: DEPTH_WORDS[value],
}));
const LANGUAGES = (Object.keys(LANGUAGE_WORDS) as Language[]).map((value) => ({
  value,
  label: LANGUAGE_WORDS[value],
}));

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((item, index) => item === b[index]);

/**
 * "Change what you see": how deep, which topics, which language, which fields. Opens on
 * the page under the headline; changes apply from the next edition.
 */
export function LearnSettingsPanel({
  settings,
  onClose,
  id,
  focusOnOpen = false,
}: {
  settings: LearnSettings;
  onClose: () => void;
  id?: string;
  /** Opened from further down the page: bring it into view and move focus to it. */
  focusOnOpen?: boolean;
}) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!focusOnOpen) return;
    heading.current?.scrollIntoView?.({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, [focusOnOpen]);
  const [depth, setDepth] = useState(settings.depth);
  const [topics, setTopics] = useState(settings.topics);
  const [language, setLanguage] = useState(settings.language);
  const [groups, setGroups] = useState(settings.groups.map((g) => g.key));
  const [problem, setProblem] = useState<string | null>(null);
  const update = useUpdateLearnSettings();

  const changed =
    depth !== settings.depth ||
    language !== settings.language ||
    !sameList(topics, settings.topics) ||
    !sameList(
      groups,
      settings.groups.map((g) => g.key),
    );

  const save = () => {
    const long = topics.find((topic) => topic.length > TOPIC_LENGTH);
    if (long) {
      setProblem(
        `Keep each topic under ${TOPIC_LENGTH} letters. "${long}" is longer.`,
      );
      return;
    }
    if (groups.length === 0) {
      setProblem("Pick the field you want to work in.");
      return;
    }
    setProblem(null);
    update.mutate(
      { depth, topics, language, groups },
      {
        onSuccess: () => {
          toast.success("Saved", {
            description: "You'll see the change from the next edition.",
          });
          onClose();
        },
        onError: (error) => setProblem(error.message),
      },
    );
  };

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="mt-10 max-w-[52rem]"
    >
      <div className="border-b-2 border-ink pb-3">
        <h2
          id={headingId}
          ref={heading}
          tabIndex={-1}
          className="type-heading scroll-mt-24 focus:outline-none"
        >
          What you see
        </h2>
        <p className="mt-1 text-ink-2">
          Changes apply from the next edition. Today's stays as it is.
        </p>
      </div>

      <Row
        label="How deep"
        hint={
          settings.depth_guessed
            ? "Tailr guessed this from your CV. Change it if it's wrong."
            : "How much you already know about AI."
        }
      >
        <Segmented
          label="How deep"
          options={DEPTHS}
          value={depth}
          onChange={setDepth}
        />
      </Row>

      <Row
        label="Topics"
        hint="Things you want to hear about. Type one and press Enter."
      >
        <ChipInput
          label="Topics"
          hideLabel
          value={topics}
          onChange={setTopics}
          max={TOPIC_MAX}
          placeholder="For example: spreadsheets, patient records"
          hint={`Up to ${TOPIC_MAX} topics.`}
        />
      </Row>

      <Row
        label="Language"
        hint="For summaries, explainers, labs and reading aloud. Tailr's own buttons stay in English."
      >
        <Segmented
          label="Language"
          options={LANGUAGES}
          value={language}
          onChange={setLanguage}
        />
      </Row>

      <GroupPicker settings={settings} value={groups} onChange={setGroups} />

      {problem && (
        <p role="alert" className="mt-4 text-pin">
          {problem}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button onClick={save} loading={update.isPending} disabled={!changed}>
          Save changes
        </Button>
        <button
          type="button"
          onClick={onClose}
          className="font-semibold text-ink-2 hover:text-ink hover:underline"
        >
          Cancel
        </button>
      </div>
    </section>
  );
}
