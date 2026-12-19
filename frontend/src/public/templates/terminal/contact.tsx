/** contact.sh: a terminal that asks for a message, and the ways to reach them. */
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { availabilityText, host } from "../../format";
import { ContactAction, CvAction } from "../../parts/actions";
import { ContactForm, type FormStyles } from "../../portfolio/ContactForm";
import type { KitProps } from "../../portfolio/PortfolioSite";
import type { PublicPage } from "../../types";
import { primary } from "./lib";
import { Prompt, TermBar } from "./shared";
import { fileProps } from "./view";

const FORM: FormStyles = {
  form: "tm-form",
  label: "tm-flabel",
  input: "tm-input",
  textarea: "tm-input tm-textarea",
  chip: "tm-choice",
  chipOn: "tm-choice tm-on",
  submit: `${primary} tm-btn-lg`,
  note: "tm-note",
  success: "tm-sent",
};

function firstName(page: PublicPage): string {
  return page.name.split(/\s+/)[0] ?? page.name;
}

function intro(page: PublicPage): string {
  const open = availabilityText(page);
  const write = page.contact_form
    ? `Write a few lines about the role or the problem; it goes straight to ${firstName(page)}'s inbox.`
    : "";
  return [open && `${open}.`, write].filter(Boolean).join(" ");
}

function Elsewhere({ page, preview }: KitProps) {
  const email = page.has_contact && page.contact_form;
  if (!email && !page.whatsapp_url && !page.links.length && !page.cv_url)
    return null;
  return (
    <div>
      <h3 className="tm-dl-label tm-elsewhere-h">Elsewhere</h3>
      <ul className="tm-links-out">
        {email && (
          <li>
            <ContactAction page={page} preview={preview} className="tm-row" />
          </li>
        )}
        {page.whatsapp_url && (
          <li>
            <a
              className="tm-row"
              href={page.whatsapp_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle aria-hidden />
              <span>WhatsApp</span>
              <span className="tm-go" aria-hidden>
                ↗
              </span>
            </a>
          </li>
        )}
        {page.links.map((link) => (
          <li key={link.url}>
            <a
              className="tm-row"
              href={link.url}
              target="_blank"
              rel="me noopener noreferrer"
            >
              <ArrowUpRight aria-hidden />
              <span>
                {link.label || host(link.url)}
                <small>{host(link.url)}</small>
              </span>
              <span className="tm-go" aria-hidden>
                ↗
              </span>
            </a>
          </li>
        ))}
        {page.cv_url && (
          <li>
            <CvAction page={page} preview={preview} className="tm-row" />
          </li>
        )}
      </ul>
    </div>
  );
}

export function Contact(props: KitProps) {
  const { page, preview } = props;
  const text = intro(page);
  const reachable =
    page.contact_form ||
    page.has_contact ||
    Boolean(page.whatsapp_url) ||
    page.links.length > 0 ||
    Boolean(page.cv_url);
  return (
    <section
      id="tm-contact"
      className="tm-pane tm-term"
      aria-labelledby="tm-contact-h"
      {...fileProps({
        file: "contact.sh",
        human: "Contact",
        icon: "sh",
        lang: "Shell",
      })}
    >
      <TermBar title="contact.sh — zsh" icon="sh" size="bash" />
      <div className="tm-term-body">
        <Prompt page={page} user="guest" command="./contact.sh" />
        <div className="tm-contact-grid">
          <div>
            <h2 className="tm-contact-h" id="tm-contact-h">
              Let's talk.
            </h2>
            {text && <p className="tm-contact-p">{text}</p>}
            {!reachable && (
              <p className="tm-contact-p">
                {firstName(page)} hasn't added a way to get in touch yet.
              </p>
            )}
            {page.contact_form ? (
              <ContactForm page={page} preview={preview} styles={FORM} />
            ) : (
              page.has_contact && (
                <div className="tm-ctas">
                  <ContactAction
                    page={page}
                    preview={preview}
                    className={`${primary} tm-btn-lg`}
                  />
                </div>
              )
            )}
          </div>
          <Elsewhere {...props} />
        </div>
      </div>
    </section>
  );
}
