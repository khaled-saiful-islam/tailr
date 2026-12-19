import { Check } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/choice";
import { Switch } from "@/components/ui/controls";
import { ImagePicker } from "@/features/public-page/components/ImagePicker";
import { imageUrl } from "@/features/public-page/api";
import { cn } from "@/lib/cn";
import {
  ACCENTS,
  TEMPLATES,
  documentUrl,
  type Accent,
  type CvOptions,
  type CvTemplate,
} from "../api";

const SECTIONS: {
  key: NonNullable<CvOptions["hidden_sections"]>[number];
  label: string;
}[] = [
  { key: "summary", label: "Profile summary" },
  { key: "experience", label: "Experience" },
  { key: "projects", label: "Projects" },
  { key: "skills", label: "Skills" },
  { key: "education", label: "Education" },
  { key: "certifications", label: "Certifications" },
  { key: "languages", label: "Languages" },
];

/** The top of your own CV in a design: the real document, small and cropped. */
function Thumbnail({
  template,
  accent,
  stamp,
}: {
  template: CvTemplate;
  accent: Accent;
  stamp: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.18);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(() =>
      setScale(element.clientWidth / 794),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={box}
      className="relative overflow-hidden rounded-doc bg-white"
      style={{ height: 1123 * scale * 0.56 }}
      aria-hidden
    >
      <iframe
        src={documentUrl(stamp, { template, accent })}
        title=""
        tabIndex={-1}
        loading="lazy"
        className="pointer-events-none absolute left-0 top-0 origin-top-left bg-white"
        style={{
          width: 794,
          height: 1123,
          transform: `scale(${scale})`,
          border: 0,
        }}
      />
    </div>
  );
}

/**
 * The six designs in a row, each showing your own CV. The one in use carries the
 * Profile tab; its one-line description sits under the row.
 */
export function DesignRow({
  template,
  accent,
  stamp,
  onTemplate,
}: {
  template: CvTemplate;
  accent: Accent;
  /** Changes when the words or photo change, so thumbnails redraw only then. */
  stamp: string;
  onTemplate: (template: CvTemplate) => void;
}) {
  const current = TEMPLATES.find((t) => t.key === template);
  return (
    <div>
      <div
        role="radiogroup"
        aria-label="Design"
        className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1.5 pt-1 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0"
      >
        {TEMPLATES.map((item) => {
          const on = template === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={item.name}
              onClick={() => onTemplate(item.key)}
              className="group w-[8.5rem] shrink-0 snap-start text-left sm:w-auto"
            >
              <span
                className={cn(
                  "block rounded-doc outline transition-[outline-color,outline-offset]",
                  on
                    ? "outline-2 outline-offset-[3px] outline-ink"
                    : "outline-1 outline-offset-0 outline-line-strong group-hover:outline-ink-3",
                )}
              >
                <Thumbnail template={item.key} accent={accent} stamp={stamp} />
              </span>
              <span className="mt-2.5 flex h-6 items-center">
                {on ? (
                  <span className="pink-block inline-flex items-center gap-1.5 px-1 text-[0.9375rem] font-semibold [--block-inset:0_-3px_-1px_-2px]">
                    <Check
                      className="size-3.5"
                      strokeWidth={2.75}
                      aria-hidden
                    />
                    {item.name}
                  </span>
                ) : (
                  <span className="text-[0.9375rem] font-semibold text-ink-2 group-hover:text-ink">
                    {item.name}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      {current && (
        <p className="mt-2 text-[0.9375rem] text-ink-2">
          <span className="font-semibold text-ink">{current.name}.</span>{" "}
          {current.note} Your words stay the same when you switch.
        </p>
      )}
    </div>
  );
}

/** The CV's accent colour, as a row of swatches. */
export function ColourPicker({
  accent,
  onAccent,
}: {
  accent: Accent;
  onAccent: (accent: Accent) => void;
}) {
  return (
    <div>
      <p className="type-label">Colour</p>
      <div
        role="radiogroup"
        aria-label="Colour"
        className="mt-2 flex flex-wrap gap-2"
      >
        {ACCENTS.map((item) => {
          const on = accent === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={item.label}
              title={item.label}
              onClick={() => onAccent(item.key)}
              className={cn(
                "grid size-9 place-items-center rounded-full ring-offset-2 ring-offset-canvas transition-shadow dark:shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.22)]",
                on ? "ring-2 ring-ink" : "hover:ring-2 hover:ring-line-strong",
              )}
              style={{ background: item.hex }}
            >
              {on && <Check className="size-4 text-white" aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Photo, spacing, paper, heading language, contact lines and which sections print. */
export function LayoutOptions({
  options,
  setOptions,
}: {
  options: CvOptions;
  setOptions: (changes: Partial<CvOptions>) => void;
}) {
  const hidden = options.hidden_sections ?? [];
  return (
    <div className="flex flex-col">
      <OptionGroup title="Photo">
        <div className="flex flex-wrap items-center gap-4">
          {options.photo_id ? (
            <img
              src={imageUrl(options.photo_id) ?? undefined}
              alt="Your photo"
              className="size-14 rounded-full border border-line object-cover"
            />
          ) : (
            <span className="grid size-14 place-items-center rounded-full bg-teal-tint text-[0.75rem] text-ink-2">
              No photo
            </span>
          )}
          <div className="flex flex-wrap gap-2">
            <ImagePicker
              purpose="avatar"
              label={options.photo_id ? "Change photo" : "Add a photo"}
              onUploaded={(image) => setOptions({ photo_id: image.id })}
            />
            {options.photo_id && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setOptions({ photo_id: null })}
              >
                Remove
              </Button>
            )}
          </div>
        </div>
        <p className="mt-2 text-[0.8125rem] text-ink-2">
          Common on Malaysian CVs; some employers prefer none. Without a photo,
          designs show your initials.
        </p>
      </OptionGroup>

      <OptionGroup title="Page">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="type-label">Spacing</p>
            <div className="mt-2">
              <Segmented
                label="Spacing"
                options={[
                  { value: "comfortable", label: "Comfortable" },
                  { value: "compact", label: "Compact" },
                ]}
                value={options.density ?? "comfortable"}
                onChange={(density) => setOptions({ density })}
              />
            </div>
          </div>
          <div>
            <p className="type-label">Paper</p>
            <div className="mt-2">
              <Segmented
                label="Paper"
                options={[
                  { value: "A4", label: "A4" },
                  { value: "Letter", label: "US Letter" },
                ]}
                value={options.paper ?? "A4"}
                onChange={(paper) => setOptions({ paper })}
              />
            </div>
          </div>
        </div>
        <div className="mt-4">
          <p className="type-label">Headings in</p>
          <div className="mt-2">
            <Segmented
              label="Headings in"
              options={[
                { value: "en", label: "English" },
                { value: "ms", label: "Bahasa Malaysia" },
              ]}
              value={options.language ?? "en"}
              onChange={(language) => setOptions({ language })}
            />
          </div>
          <p className="mt-1.5 text-[0.8125rem] text-ink-2">
            To translate your words too, use Improve with AI.
          </p>
        </div>
      </OptionGroup>

      <OptionGroup title="Contact">
        <div className="flex flex-col gap-3">
          <Switch
            label="Show my email"
            checked={options.show_email !== false}
            onCheckedChange={(show_email) => setOptions({ show_email })}
          />
          <Switch
            label="Show my phone number on my downloads"
            checked={options.show_phone !== false}
            onCheckedChange={(show_phone) => setOptions({ show_phone })}
          />
          <p className="pl-[3.25rem] text-[0.8125rem] text-ink-2">
            A shared CV never shows your phone number.
          </p>
        </div>
      </OptionGroup>

      <OptionGroup title="Sections" hint="Leave out what doesn't help this CV.">
        <div className="grid gap-3 sm:grid-cols-2">
          {SECTIONS.map((section) => (
            <Switch
              key={section.key}
              label={section.label}
              checked={!hidden.includes(section.key)}
              onCheckedChange={(on) =>
                setOptions({
                  hidden_sections: on
                    ? hidden.filter((s) => s !== section.key)
                    : [...hidden, section.key],
                })
              }
            />
          ))}
        </div>
      </OptionGroup>
    </div>
  );
}

function OptionGroup({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="rule-dots-top py-5 first:bg-none first:pt-0">
      <h3 className="text-[1.0625rem] font-semibold">{title}</h3>
      {hint && <p className="mt-0.5 text-[0.875rem] text-ink-2">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}
