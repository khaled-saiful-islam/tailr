import type { ApplicationUpdate } from "../../api";
import { AppliedNow } from "./now/AppliedNow";
import { ClosedNow, OfferNow } from "./now/EndNow";
import { InterviewNow } from "./now/InterviewNow";
import type { NowProps } from "./now/NowShell";
import { PreparingNow } from "./now/PreparingNow";
import { SavedNow } from "./now/SavedNow";

/** What to do now for this stage. */
export function NowCard({
  app,
  onMove,
  save,
}: NowProps & { save: (patch: ApplicationUpdate, delay?: number) => void }) {
  switch (app.stage) {
    case "saved":
      return <SavedNow app={app} onMove={onMove} />;
    case "preparing":
      return <PreparingNow app={app} onMove={onMove} />;
    case "applied":
      return <AppliedNow app={app} onMove={onMove} />;
    case "interview":
      return <InterviewNow app={app} onMove={onMove} save={save} />;
    case "offer":
      return <OfferNow />;
    case "rejected":
      return <ClosedNow app={app} onMove={onMove} />;
  }
}
