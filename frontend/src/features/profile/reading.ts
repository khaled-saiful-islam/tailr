/** Where a CV import is, as the reader shows it. */
export type ScanStage = "uploading" | "reading" | "understanding" | "done";

/** The four steps of reading a CV, each with what it does. */
export const STEPS: { stage: ScanStage; label: string; detail: string }[] = [
  { stage: "uploading", label: "Upload", detail: "Opening your file." },
  {
    stage: "reading",
    label: "Read the text",
    detail: "Pulling the text from every page and checking it's a CV.",
  },
  {
    stage: "understanding",
    label: "Understand it",
    detail:
      "Finding your job titles and employers, achievements with numbers, skills and tools, education and certificates.",
  },
  {
    stage: "done",
    label: "Ready",
    detail: "You check everything before it's saved.",
  },
];

/** The import's status in the reader's steps. */
export function scanStage(status: string | undefined): ScanStage {
  if (status === "understanding") return "understanding";
  if (status === "ready" || status === "applied") return "done";
  return status ? "reading" : "uploading";
}

/** "Step 2 of 4: read the text.": the one line a screen reader hears as the read moves on. */
export function stepLine(stage: ScanStage): string {
  if (stage === "done") return "Done. Your CV is ready to check.";
  const index = STEPS.findIndex((step) => step.stage === stage);
  const label = STEPS[index]?.label.toLowerCase() ?? stage;
  return `Step ${index + 1} of ${STEPS.length}: ${label}.`;
}

/** "18 seconds", "1 min 5 s": how long the CV has been reading. */
export function elapsedLabel(seconds: number): string {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes} min ${seconds % 60} s`;
}
