import { cn } from "@/lib/cn";
import { panelId, tabId, type LearnTab } from "../tabs";

const TABS: { key: LearnTab; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "saved", label: "Saved" },
  { key: "chats", label: "Chats" },
];

/** Today's edition, Saved or Chats: the open one printed on the hand-cut pink block. */
export function LearnTabs({
  tab,
  onChange,
  counts,
}: {
  tab: LearnTab;
  onChange: (tab: LearnTab) => void;
  counts: Partial<Record<LearnTab, number>>;
}) {
  return (
    <div role="tablist" aria-label="Show" className="flex items-end gap-1">
      {TABS.map((item) => {
        const selected = tab === item.key;
        const count = counts[item.key];
        return (
          <button
            key={item.key}
            id={tabId(item.key)}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={panelId(item.key)}
            onClick={() => onChange(item.key)}
            className={cn(
              "inline-flex min-h-11 items-center gap-2 rounded-[3px] px-3.5 text-base font-semibold transition-colors",
              selected
                ? "pink-block text-on-pink"
                : "text-ink-2 hover:bg-teal-tint hover:text-ink",
            )}
          >
            {item.label}
            {count !== undefined && (
              <span className="type-figure text-[1.125rem] leading-none">
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
