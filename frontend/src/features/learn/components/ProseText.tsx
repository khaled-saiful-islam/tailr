/**
 * Text Tailr wrote for an explainer or lab. The writer marks code with backticks and cites
 * sources as [1] or [2, 3]; the code shows as code, and the marks are left out because the
 * piece lists its sources at the foot.
 */
const INLINE_CODE = /`([^`\n]+)`/;
// A citation stands on its own ("as shown [1]."), unlike an index in code ("items[0]").
const CITATION = /\s*\[\d+(?:\s*,\s*\d+)*\](?![\w(])/g;

function withoutCitations(text: string): string {
  return text.replace(CITATION, (match: string, offset: number) => {
    const before = text[offset - 1] ?? "";
    return /^\s/.test(match) || !/\w/.test(before) ? "" : match;
  });
}

export function ProseText({ text }: { text: string }) {
  // Splitting on a capture group alternates prose (even) and code (odd).
  const parts = withoutCitations(text).split(INLINE_CODE);
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <code
            key={index}
            className="rounded-[3px] bg-surface-2 px-1 font-mono text-[0.875em] text-ink"
          >
            {part}
          </code>
        ) : (
          part
        ),
      )}
    </>
  );
}
