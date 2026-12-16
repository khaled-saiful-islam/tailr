import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/controls";
import { usePasteCv, useUploadCv } from "../api";
import { Dropzone } from "../components/Dropzone";

const MIN_TEXT = 80;

const QUIET_LINK =
  "font-semibold text-chalk underline-offset-4 hover:underline";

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
    <div className="mx-auto w-full max-w-[80rem] px-5 pb-16 pt-8 sm:px-8 lg:px-16 lg:pt-12">
      <div className="max-w-[48rem]">
        <header>
          <h1 className="type-title">Upload your CV</h1>
          <p className="mt-3 text-[1.0625rem] text-ink-2">
            Tailr reads it and fills in your profile for you. You check
            everything before it's saved.
          </p>
        </header>

        <div className="mt-8">
          <Dropzone
            busy={upload.isPending}
            onFile={onFile}
            onReject={(message) => toast.error(message)}
          />
        </div>

        <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
          <button
            type="button"
            onClick={() => setPasting((value) => !value)}
            aria-expanded={pasting}
            aria-controls="cv-paste"
            className={QUIET_LINK}
          >
            {pasting ? "Hide the text box" : "Paste it as text instead"}
          </button>
          <Link to="/profile" className={QUIET_LINK}>
            No CV? Type it in instead
          </Link>
        </p>

        {pasting && (
          <section
            id="cv-paste"
            aria-label="Paste your CV"
            className="mt-6 border-t border-line pt-6"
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
              <p className="text-[0.8125rem] text-ink-3">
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

        <p className="mt-8 border-t border-line pt-5 text-[0.9375rem] text-ink-2">
          <span className="font-semibold text-ink">From LinkedIn?</span> Open
          your profile, choose More, then Save to PDF, and upload that file
          here.
        </p>
      </div>
    </div>
  );
}
