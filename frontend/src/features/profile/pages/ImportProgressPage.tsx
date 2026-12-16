import { CircleAlert, ScanText } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { useApplyImport, useImport, useProfile } from "../api";
import { ReadingStatus } from "../components/ReadingStatus";
import { ResumePreview } from "../components/ResumePreview";
import { scanStage } from "../reading";
import { normalize, type ImportOut } from "../types";

const FINAL = new Set<ImportOut["status"]>(["ready", "failed", "applied"]);

const QUIET_LINK =
  "font-semibold text-chalk underline-offset-4 hover:underline";

export function ImportProgressPage() {
  const { importId = "" } = useParams();
  const query = useImport(importId);
  const profile = useProfile();
  const apply = useApplyImport();
  const navigate = useNavigate();
  const item = query.data;

  const save = (mode: "replace" | "merge") =>
    apply.mutate(
      { id: importId, mode },
      {
        onSuccess: () => {
          toast.success(
            mode === "merge" ? "Added to your profile" : "Profile saved",
          );
          navigate("/profile", { replace: true });
        },
        onError: (error) => toast.error(error.message),
      },
    );

  if (query.isError) {
    return (
      <Shell title="We couldn't open this upload">
        <div className="mt-8">
          <Problem message={query.error.message} />
        </div>
      </Shell>
    );
  }
  if (!item || !FINAL.has(item.status)) {
    return (
      <Shell title="Reading your CV" filename={item?.filename}>
        <div className="mt-8 max-w-[40rem]">
          <ReadingStatus
            stage={scanStage(item?.status)}
            startedAt={item?.created_at}
            scanned={item?.used_vision}
          />
        </div>
      </Shell>
    );
  }

  const ready = item.status === "ready";
  const failed = item.status === "failed";
  const draft = item.draft ? normalize(item.draft) : null;
  const hasProfile = profile.data?.exists ?? false;
  const title = ready
    ? "Check what Tailr found"
    : failed
      ? "We couldn't read that CV"
      : "Saved to your profile";

  return (
    <Shell title={title} filename={item.filename}>
      <div className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          {failed && (
            <Problem message={item.error ?? "Something went wrong."} />
          )}

          {item.status === "applied" && (
            <Link to="/profile" className={QUIET_LINK}>
              Open my profile
            </Link>
          )}

          {item.used_vision && ready && (
            <p className="mb-6 flex gap-2.5 border-b border-line pb-4 text-[0.9375rem] text-ink-2">
              <ScanText
                className="mt-0.5 size-4 shrink-0 text-chalk"
                aria-hidden
              />
              Your file was a scan, so Tailr read it like a person would. Check
              names and numbers carefully.
            </p>
          )}

          {ready && item.stats && (
            <div>
              <h2 className="type-heading border-b-2 border-ink pb-3">
                What Tailr found
              </h2>
              <dl className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2">
                {[
                  ["Roles", item.stats.experiences],
                  ["Achievements", item.stats.achievements],
                  ["Skills", item.stats.skills],
                  ["Qualifications", item.stats.education],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex flex-col-reverse border-b border-line py-3 pr-4"
                  >
                    <dt className="mt-1 text-[0.875rem] text-ink-2">{label}</dt>
                    <dd className="type-figure text-[1.75rem] leading-none">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-5 text-ink-2">
                Check the page <span className="lg:hidden">below</span>
                <span className="hidden lg:inline">on the right</span>. Anything
                you change later is saved as you type.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                {hasProfile ? (
                  <>
                    <Button
                      size="lg"
                      loading={
                        apply.isPending && apply.variables?.mode === "merge"
                      }
                      onClick={() => save("merge")}
                    >
                      Add to my profile
                    </Button>
                    <Button
                      size="lg"
                      variant="secondary"
                      loading={
                        apply.isPending && apply.variables?.mode === "replace"
                      }
                      onClick={() => save("replace")}
                    >
                      Replace my profile
                    </Button>
                  </>
                ) : (
                  <Button
                    size="lg"
                    loading={apply.isPending}
                    onClick={() => save("replace")}
                  >
                    Save to my profile
                  </Button>
                )}
              </div>
              <Link
                to="/profile/import"
                className={`mt-4 inline-block ${QUIET_LINK}`}
              >
                Upload a different file
              </Link>
            </div>
          )}
        </div>

        {draft && (
          <div className="lg:col-span-7 lg:border-l lg:border-line lg:pl-12">
            <ResumePreview doc={draft} />
          </div>
        )}
      </div>
    </Shell>
  );
}

function Shell({
  title,
  filename,
  children,
}: {
  title: string;
  filename?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[80rem] px-5 pb-16 pt-8 sm:px-8 lg:px-16 lg:pt-12">
      <header>
        <h1 className="type-title">{title}</h1>
        {filename && (
          <p className="mt-3 text-[1.0625rem] text-ink-2 [overflow-wrap:anywhere]">
            {filename}
          </p>
        )}
      </header>
      {children}
    </div>
  );
}

function Problem({ message }: { message: string }) {
  return (
    <div className="max-w-[40rem]">
      <p role="alert" className="flex gap-2.5 border-t-2 border-pin pt-4">
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-pin" aria-hidden />
        {message}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button asChild>
          <Link to="/profile/import">Try another file</Link>
        </Button>
        <Link to="/profile" className={QUIET_LINK}>
          Fill it in myself
        </Link>
      </div>
    </div>
  );
}
