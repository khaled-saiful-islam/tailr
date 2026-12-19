import { CircleAlert, FileText, ScanText } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { useApplyImport, useImport, useProfile } from "../api";
import { CropMarks } from "../components/CropMarks";
import { HeroFigure, PageHero } from "../components/PageHero";
import { ReadingStatus } from "../components/ReadingStatus";
import { ResumePreview } from "../components/ResumePreview";
import { PROFILE_PAGE, TEXT_ACTION } from "../layout";
import { scanStage, STEPS } from "../reading";
import { normalize, type ImportOut } from "../types";

const FINAL = new Set<ImportOut["status"]>(["ready", "failed", "applied"]);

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
        <div className="mt-10">
          <Problem message={query.error.message} />
        </div>
      </Shell>
    );
  }
  if (!item || !FINAL.has(item.status)) {
    const stage = scanStage(item?.status);
    const step = STEPS.findIndex((s) => s.stage === stage) + 1;
    return (
      <Shell
        title="Reading your CV"
        filename={item?.filename}
        figure={
          <HeroFigure
            above="Step"
            value={String(step)}
            below={`of ${STEPS.length}`}
          />
        }
      >
        <div className="mt-10 max-w-[42rem]">
          <ReadingStatus
            stage={stage}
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
    <Shell
      title={title}
      filename={item.filename}
      figure={
        ready ? (
          <Stamp pink above="Ready" below="to check" />
        ) : item.status === "applied" ? (
          <Stamp above="Saved" below="to profile" />
        ) : undefined
      }
    >
      <div className="mt-10 grid gap-x-14 gap-y-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          {failed && (
            <Problem message={item.error ?? "Something went wrong."} />
          )}

          {item.status === "applied" && (
            <Link to="/profile" className={TEXT_ACTION}>
              Open my profile
            </Link>
          )}

          {item.used_vision && ready && (
            <p className="panel-teal mb-8 flex gap-2.5 px-4 py-3 text-[0.9375rem] text-ink-2">
              <ScanText
                className="mt-0.5 size-4 shrink-0 text-teal-deep"
                aria-hidden
              />
              Your file was a scan, so Tailr read it like a person would. Check
              names and numbers carefully.
            </p>
          )}

          {ready && item.stats && (
            <section aria-labelledby="found-heading">
              <h2 id="found-heading" className="rule-top type-heading">
                What Tailr found
              </h2>
              <dl className="mt-2 grid grid-cols-2 gap-x-6 sm:grid-cols-4 lg:grid-cols-2">
                {[
                  ["Roles", item.stats.experiences],
                  ["Achievements", item.stats.achievements],
                  ["Skills", item.stats.skills],
                  ["Qualifications", item.stats.education],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rule-dots flex flex-col-reverse py-3.5"
                  >
                    <dt className="mt-1 text-[0.9375rem] font-semibold text-ink-2">
                      {label}
                    </dt>
                    <dd className="type-figure text-[2.75rem] leading-[0.9] text-teal-deep">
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
              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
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
              <Link to="/profile/import" className={`mt-3 ${TEXT_ACTION}`}>
                Upload a different file
              </Link>
            </section>
          )}
        </div>

        {draft && (
          <div className="relative lg:col-span-7">
            <CropMarks />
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
  figure,
  children,
}: {
  title: string;
  filename?: string;
  figure?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={PROFILE_PAGE}>
      <PageHero
        figure={figure}
        title={title}
        lede={
          filename ? (
            <span className="inline-flex max-w-full items-start gap-2">
              <FileText
                className="mt-1 size-4 shrink-0 text-teal-deep"
                aria-hidden
              />
              <span className="[overflow-wrap:anywhere]">{filename}</span>
            </span>
          ) : undefined
        }
      />
      {children}
    </div>
  );
}

/** A rubber stamp pressed beside the title: "Ready to check", "Saved to profile". */
function Stamp({
  above,
  below,
  pink = false,
}: {
  above: string;
  below: string;
  pink?: boolean;
}) {
  return (
    <p
      className={`rubber-stamp mt-1 md:mt-3 ${pink ? "rubber-stamp-pink" : ""}`}
    >
      <b>{above}</b>
      <small>{below}</small>
    </p>
  );
}

function Problem({ message }: { message: string }) {
  return (
    <div className="max-w-[40rem]">
      <p role="alert" className="panel-pink flex gap-2.5 px-4 py-3.5 text-ink">
        <CircleAlert
          className="mt-0.5 size-5 shrink-0 text-pink-deep"
          aria-hidden
        />
        {message}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button asChild>
          <Link to="/profile/import">Try another file</Link>
        </Button>
        <Link to="/profile" className={TEXT_ACTION}>
          Fill it in myself
        </Link>
      </div>
    </div>
  );
}
