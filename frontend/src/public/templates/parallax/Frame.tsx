/**
 * The page around the scenes: a top bar that inverts over whatever it passes,
 * the greeting intro, the footer signature and the phone's action bar.
 */
import { Menu, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { CvAction, MadeWithTailr, ModeAction } from "../../parts/actions";
import { MobileBar } from "../../parts/MobileBar";
import { lastUpdated } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import { navItems, useRoute } from "../../portfolio/routing";
import type { PublicPage } from "../../types";
import { place } from "../bento/place";
import { useLocalTime } from "../bento/useLocalTime";
import { introWords } from "./greeting";
import { hasContent } from "./lib";
import { ScenesContext, useScenes, useStill } from "./scenes";

function Nav({
  page,
  onNavigate,
}: {
  page: PublicPage;
  onNavigate?: () => void;
}) {
  const { onePage, route } = useRoute();
  const items = navItems(onePage).filter((item) => hasContent(page, item.to));
  return (
    <ul onClick={onNavigate}>
      {items.map((item) => {
        const on =
          !onePage &&
          (route.page === item.to.page ||
            (route.page === "project" && item.to.page === "work"));
        return (
          <li key={item.label}>
            <PortfolioLink
              to={item.to}
              className={on ? "plx-roll is-on" : "plx-roll"}
            >
              <span data-text={item.label}>{item.label}</span>
            </PortfolioLink>
          </li>
        );
      })}
    </ul>
  );
}

const introKey = (slug: string) => `plx-intro-${slug}`;

/** Whether this visitor has already been greeted in this browser session. */
function greeted(slug: string): boolean {
  try {
    return Boolean(sessionStorage.getItem(introKey(slug)));
  } catch {
    return false;
  }
}

/** How long the greeting holds the page before the hero comes in. */
function introLength(words: number): number {
  return words ? 520 + (words - 1) * 240 + 450 : 0;
}

/** "Hello · Hai · 你好", once per visit, only in the person's own languages. */
function Intro({ words, slug }: { words: string[]; slug: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step < 0) return;
    const last = step >= words.length;
    const timer = window.setTimeout(
      () => setStep(last ? -1 : step + 1),
      last ? 950 : step === 0 ? 520 : 240,
    );
    if (last) {
      try {
        sessionStorage.setItem(introKey(slug), "1");
      } catch {
        // Private windows may refuse storage; the greeting then plays again.
      }
    }
    return () => window.clearTimeout(timer);
  }, [step, words.length, slug]);
  if (step < 0) return null;
  const leaving = step >= words.length;
  return (
    <div className={`plx-intro ${leaving ? "is-leaving" : ""}`} aria-hidden>
      <p>
        <span className="plx-intro-dot" />
        {words[Math.min(step, words.length - 1)]}
      </p>
    </div>
  );
}

function Footer({ page }: KitProps) {
  const where = place(page.location);
  const time = useLocalTime(where?.zone ?? null);
  const first = page.name.split(/\s+/)[0] ?? page.name;
  return (
    <footer className="plx-foot">
      <p className="plx-sign" aria-hidden data-fit>
        {first}
        <span className="plx-sign-dot">.</span>
      </p>
      <dl className="plx-foot-grid">
        <div>
          <dt>Updated</dt>
          <dd>{lastUpdated(page)}</dd>
        </div>
        {where && time && (
          <div>
            <dt>Local time</dt>
            <dd>
              {time.hours}:{time.minutes} · {where.city}
            </dd>
          </div>
        )}
        {page.links.length > 0 && (
          <div className="plx-foot-links">
            <dt>Elsewhere</dt>
            <dd>
              {page.links.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="me nofollow ugc noopener noreferrer"
                >
                  {link.label}
                </a>
              ))}
            </dd>
          </div>
        )}
        <div className="plx-foot-made">
          <dt className="plx-sr">Made with</dt>
          <dd>
            <MadeWithTailr />
          </dd>
        </div>
      </dl>
    </footer>
  );
}

export function Frame(props: KitProps & { children: ReactNode }) {
  const { page, mode, onToggleMode, preview, children } = props;
  const root = useRef<HTMLDivElement>(null);
  const still = useStill();
  const scroller = useScenes(root, still);
  const [open, setOpen] = useState(false);
  const { onePage } = useRoute();
  const hasNav = navItems(onePage).some((item) => hasContent(page, item.to));
  const [words] = useState(() =>
    preview || still || greeted(page.slug) ? [] : introWords(page),
  );

  return (
    <ScenesContext.Provider value={{ scroller, still }}>
      <div
        ref={root}
        className={`plx ${still ? "is-still" : ""}`}
        style={{ "--intro": `${introLength(words.length)}ms` } as CSSProperties}
      >
        {words.length > 0 && <Intro words={words} slug={page.slug} />}
        <header className="plx-top">
          <div className="plx-top-in">
            <PortfolioLink
              to={{ page: "home" }}
              className="plx-brand"
              ariaLabel={`${page.name}, home`}
            >
              <span aria-hidden>©</span> <span>{page.name}</span>
            </PortfolioLink>
            {hasNav && (
              <nav aria-label="Sections" className="plx-nav">
                <Nav page={page} />
              </nav>
            )}
            <div className="plx-top-actions">
              <CvAction page={page} preview={preview} className="plx-top-cv">
                Résumé
              </CvAction>
              <ModeAction
                mode={mode}
                onToggle={onToggleMode}
                className="plx-icon"
              />
              {hasNav && (
                <button
                  type="button"
                  className="plx-icon plx-menu-btn"
                  onClick={() => setOpen((value) => !value)}
                  aria-expanded={open}
                  aria-label={open ? "Close menu" : "Open menu"}
                >
                  {open ? <X aria-hidden /> : <Menu aria-hidden />}
                </button>
              )}
            </div>
          </div>
        </header>
        {open && hasNav && (
          <nav aria-label="Menu" className="plx-menu">
            <Nav page={page} onNavigate={() => setOpen(false)} />
          </nav>
        )}
        <main className="plx-main">{children}</main>
        <Footer {...props} />
        <MobileBar
          {...props}
          hideAt="@3xl:hidden"
          bar="plx-mbar"
          primary="plx-mbar-primary"
          secondary="plx-mbar-secondary"
          menu="rounded-2xl"
        />
      </div>
    </ScenesContext.Provider>
  );
}
