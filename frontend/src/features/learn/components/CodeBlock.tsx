import { Copy } from "lucide-react";
import { copyText } from "@/lib/clipboard";

/** Code to run on your own machine, with a copy button. Long lines scroll inside the block. */
export function CodeBlock({ code, label }: { code: string; label: string }) {
  return (
    <div className="mt-3 rounded-doc border border-line-strong bg-surface-2">
      <div className="flex items-center justify-between gap-3 border-b border-line py-1 pl-3 pr-1">
        <span className="type-label text-ink-2">Code</span>
        <button
          type="button"
          onClick={() => void copyText(code, "Code")}
          className="press inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 text-[0.8125rem] font-semibold text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink"
        >
          <Copy className="size-3.5" aria-hidden />
          Copy
          <span className="sr-only"> {label}</span>
        </button>
      </div>
      <pre
        tabIndex={0}
        aria-label={label}
        className="overflow-x-auto px-3 py-2.5 font-mono text-[0.8125rem] leading-relaxed text-ink"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}
