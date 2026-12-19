import type { ApplicationDetail } from "../api";
import { dayLabel } from "../dates";
import { STAGE_LABEL } from "../stages";

type Event = ApplicationDetail["events"][number];

function sentence(event: Event): string {
  switch (event.kind) {
    case "added":
      return event.stage ? `Added to ${STAGE_LABEL[event.stage]}` : "Added";
    case "stage":
      return event.stage ? `Moved to ${STAGE_LABEL[event.stage]}` : "Moved";
    case "next_step":
      return `Next step: ${event.detail.text ?? "set"}`;
    case "followed_up":
      return "Followed up";
  }
}

/** What happened, newest first. */
export function History({ events }: { events: Event[] }) {
  if (!events.length) return null;
  return (
    <ol className="flex flex-col">
      {events.map((event) => (
        <li
          key={event.id}
          className="rule-dots flex items-baseline justify-between gap-4 py-2.5 text-[0.9375rem] last:bg-none"
        >
          <span>{sentence(event)}</span>
          <span className="shrink-0 text-ink-2">{dayLabel(event.at)}</span>
        </li>
      ))}
    </ol>
  );
}
