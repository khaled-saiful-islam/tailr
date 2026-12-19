import { Check, Send } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { useTrack, useUpdateApplication } from "@/features/tracker/api";
import { APPLIED_MESSAGE } from "@/features/tracker/messages";
import { STAGE_LABEL } from "@/features/tracker/stages";
import type { Kit } from "../api";

function shortDate(iso: string): string {
  return new Intl.DateTimeFormat("en-MY", {
    day: "numeric",
    month: "short",
  }).format(new Date(iso));
}

/** After sending the application on the job site: one tap to record it. */
export function AppliedAction({
  kit,
  primary = false,
}: {
  kit: Kit;
  primary?: boolean;
}) {
  const track = useTrack();
  const update = useUpdateApplication();
  const application = kit.application;
  const early =
    !application ||
    application.stage === "saved" ||
    application.stage === "preparing";

  if (application && !early) {
    const label =
      application.stage === "applied" && application.applied_at
        ? `Applied ${shortDate(application.applied_at)}`
        : STAGE_LABEL[application.stage];
    return (
      <Link
        to={`/applications/${application.id}`}
        className="inline-flex min-h-9 items-center gap-2 rounded-[3px] px-3.5 py-1.5 text-[0.875rem] font-semibold text-ink shadow-[inset_0_0_0_1.75px_var(--ink)] transition-colors hover:bg-pink-tint"
      >
        <Check className="size-4 text-teal-deep" aria-hidden strokeWidth={3} />
        {label}
        <span className="sr-only">, open in your tracker</span>
      </Link>
    );
  }

  const options = {
    onSuccess: () => toast.success(APPLIED_MESSAGE),
    onError: (error: Error) => toast.error(error.message),
  };
  const apply = () => {
    if (application)
      update.mutate({ id: application.id, stage: "applied" }, options);
    else if (kit.match_id)
      track.mutate({ match_id: kit.match_id, stage: "applied" }, options);
  };
  if (!application && !kit.match_id) return null;
  return (
    <Button
      size="sm"
      variant={primary ? "primary" : "secondary"}
      icon={<Send className="size-3.5" />}
      loading={update.isPending || track.isPending}
      onClick={apply}
    >
      I've applied
    </Button>
  );
}
