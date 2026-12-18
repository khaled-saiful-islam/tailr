import { tabVars } from "@/app/nav";
import { cn } from "@/lib/cn";
import { panelId, tabId, type LearnTab } from "../tabs";

const TABS: { key: LearnTab; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "saved", label: "Saved" },
];

/** Folder tabs standing on the list's ink rule; the open one takes Learn's teal. */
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
    <div
      role="tablist"
      aria-label="Show"
      style={tabVars("learn")}
      className="flex items-end gap-1 border-b-2 border-ink"
    >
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
              "type-tab flex items-center gap-2 rounded-t-[6px] px-4 transition-colors",
              selected
                ? "h-10 bg-[var(--tab)] text-[var(--tab-ink)]"
                : "h-9 bg-surface-2 text-ink-2 hover:bg-surface-3 hover:text-ink",
            )}
          >
            {item.label}
            {count !== undefined && (
              <span className="type-figure text-[0.8125rem]">{count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
