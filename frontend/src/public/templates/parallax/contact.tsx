/**
 * Contact: the page curves into the dark, a big round button leans toward the
 * pointer, and the person's own ways to be reached sit in a row of pills.
 */
import { useEffect, useRef } from "react";
import { availabilityText } from "../../format";
import { ContactAction, CvAction } from "../../parts/actions";
import { ContactForm } from "../../portfolio/ContactForm";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { useScenesContext } from "./scenes";
import { Portrait } from "./shared";

/** The button follows a fine pointer a little, and springs back when it leaves. */
function useMagnet() {
  const ref = useRef<HTMLDivElement>(null);
  const { still } = useScenesContext();
  useEffect(() => {
    const el = ref.current;
    if (!el || still || !matchMedia("(pointer: fine)").matches) return;
    const move = (event: PointerEvent) => {
      const box = el.getBoundingClientRect();
      const x = (event.clientX - box.left - box.width / 2) * 0.28;
      const y = (event.clientY - box.top - box.height / 2) * 0.28;
      el.style.setProperty("--mx", `${x.toFixed(1)}px`);
      el.style.setProperty("--my", `${y.toFixed(1)}px`);
    };
    const leave = () => {
      el.style.setProperty("--mx", "0px");
      el.style.setProperty("--my", "0px");
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [still]);
  return ref;
}

const FORM = {
  form: "plx-form-in",
  label: "plx-form-label",
  input: "plx-input",
  textarea: "plx-input plx-textarea",
  chip: "plx-chip",
  chipOn: "plx-chip is-on",
  submit: "plx-submit",
  note: "plx-form-note",
  success: "plx-form-done",
};

export function Contact({ page, preview }: KitProps) {
  const magnet = useMagnet();
  const status = availabilityText(page);
  return (
    <section
      className="plx-contact"
      data-plx="entry"
      aria-labelledby="plx-contact-title"
    >
      <div className="plx-curve" aria-hidden />
      <div className="plx-wrap">
        <div className="plx-contact-head">
          <span className="plx-me">
            <Portrait page={page} />
          </span>
          <h2 id="plx-contact-title" className="plx-contact-title">
            Let’s work <br />
            <em>together</em>
          </h2>
        </div>
        <div className="plx-contact-rule">
          {page.has_contact && (
            <div className="plx-magnet" ref={magnet}>
              <ContactAction
                page={page}
                preview={preview}
                className="plx-big-btn"
              >
                Get in touch
              </ContactAction>
            </div>
          )}
        </div>
        <div className="plx-contact-row">
          {status && (
            <p className="plx-avail">
              <span className="plx-live-dot" aria-hidden /> {status}
            </p>
          )}
          <div className="plx-pills">
            {page.whatsapp_url && (
              <a
                href={page.whatsapp_url}
                target="_blank"
                rel="noopener noreferrer"
                className="plx-pill"
              >
                WhatsApp
              </a>
            )}
            <CvAction page={page} preview={preview} className="plx-pill" />
            {page.links.map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="me nofollow ugc noopener noreferrer"
                className="plx-pill"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
        {page.contact_form && (
          <div className="plx-form">
            <h3 className="plx-label">Or leave a message</h3>
            <ContactForm page={page} preview={preview} styles={FORM} />
          </div>
        )}
      </div>
    </section>
  );
}
