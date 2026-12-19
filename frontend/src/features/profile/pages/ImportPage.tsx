import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/controls";
import { usePasteCv, useUploadCv } from "../api";
import { Dropzone } from "../components/Dropzone";
import { PageHero, Ticket } from "../components/PageHero";
import { PROFILE_PAGE, TEXT_ACTION } from "../layout";

const MIN_TEXT = 80;

export function ImportPage() {
  const navigate = useNavigate();
  const upload = useUploadCv();
  const paste = usePasteCv();
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState("");

  const open = (id: string) => navigate(`/profile/import/${id}`);

  const onFile = (file: File) =>
    upload.mutate(file, {
      onSuccess: (item) => open(item.id),
      onError: (error) => toast.error(error.message),
    });

  const onPaste = () =>
    paste.mutate(text, {
      onSuccess: (item) => open(item.id),
      onError: (error) => toast.error(error.message),
    });

  const length = text.trim().length;

  return (
    <div className={PROFILE_PAGE}>
      <PageHero
        title="Upload your CV"
        lede="Tailr reads it and fills in your profile for you. You check everything before it's saved."
        aside={
          <Ticket title="From LinkedIn?">
            <p>
              Open your profile, choose More, then Save to PDF, and upload that
              file here.
            </p>
          </Ticket>
        }
      >
        <div className="mt-8 max-w-[52rem]">
          <Dropzone
            busy={upload.isPending}
            onFile={onFile}
            onReject={(message) => toast.error(message)}
          />

          <p className="mt-6 flex flex-wrap gap-x-7 gap-y-1">
            <button
              type="button"
              onClick={() => setPasting((value) => !value)}
              aria-expanded={pasting}
              aria-controls="cv-paste"
              className={TEXT_ACTION}
            >
              {pasting ? "Hide the text box" : "Paste it as text instead"}
            </button>
            <Link to="/profile" className={TEXT_ACTION}>
              No CV? Type it in instead
            </Link>
          </p>

          {pasting && (
            <section
              id="cv-paste"
              aria-label="Paste your CV"
              className="rule-top mt-6"
            >
              <label htmlFor="cv-text" className="type-label">
                Your CV
              </label>
              <TextArea
                id="cv-text"
                className="mt-2 min-h-48"
                placeholder="Paste everything: your roles, achievements, education and skills."
                value={text}
                onChange={(event) => setText(event.target.value)}
                autoFocus
              />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[0.8125rem] text-ink-2">
                  {length < MIN_TEXT
                    ? `Paste at least ${MIN_TEXT} characters.`
                    : `${length.toLocaleString()} characters`}
                </p>
                <Button
                  disabled={length < MIN_TEXT}
                  loading={paste.isPending}
                  onClick={onPaste}
                >
                  Read this text
                </Button>
              </div>
            </section>
          )}
        </div>
      </PageHero>
    </div>
  );
}
