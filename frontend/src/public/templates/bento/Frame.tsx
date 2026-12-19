/** The page around the tiles: a floating top bar, the footer with local time, the phone bar. */
import { Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type PointerEvent, type ReactNode } from "react";
import { CvAction, MadeWithTailr, ModeAction } from "../../parts/actions";
import { MobileBar } from "../../parts/MobileBar";
import { lastUpdated } from "../../portfolio/data";
import type { KitProps } from "../../portfolio/PortfolioSite";
import { PortfolioLink } from "../../portfolio/route";
import { navItems, useRoute } from "../../portfolio/routing";
import { monogram } from "./layout";
import { place } from "./place";
import { useLocalTime } from "./useLocalTime";

/** One listener lights every tile in a grid from where the pointer is. */
function spotlight(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse") return;
  const grid = (event.target as Element).closest?.(
    ".bn-grid, .bn-fill, .bn-cols, .bn-quotes",
  );
  if (!grid) return;
  grid.querySelectorAll<HTMLElement>(".bn-tile").forEach((tile) => {
    const box = tile.getBoundingClientRect();
    tile.style.setProperty("--mx", `${event.clientX - box.left}px`);
    tile.style.setProperty("--my", `${event.clientY - box.top}px`);
  });
}

function Brand({ page }: KitProps) {
  const [first, last] = monogram(page.name);
  return (
    <PortfolioLink
      to={{ page: "home" }}
      className="bn-brand"
      ariaLabel={`${page.name}, home`}
    >
      {page.photo_url ? (
        <img src={page.photo_url} alt="" className="bn-brand-photo" />
      ) : (
        <span className="bn-brand-mark" aria-hidden>
          {first}
          {last}
        </span>
      )}
      <span>{page.name}</span>
    </PortfolioLink>
  );
}

function Nav({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className: string;
}) {
  const { onePage, route } = useRoute();
  return (
    <nav aria-label="Sections" className={className}>
      <ul onClick={onNavigate}>
        {navItems(onePage).map((item) => {
          const active =
            !onePage &&
            (route.page === item.to.page ||
              (route.page === "project" && item.to.page === "work"));
          return (
            <li key={item.label}>
              <PortfolioLink to={item.to} className={active ? "is-on" : ""}>
                {item.label}
              </PortfolioLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Footer({ page }: KitProps) {
  const where = place(page.location);
  const time = useLocalTime(where?.zone ?? null);
  return (
    <footer className="bn-foot">
      <span>
        {page.name} · updated {lastUpdated(page)}
      </span>
      {where && time && (
        <span className="bn-mono">
          {time.hours}:{time.minutes} in {where.city}
        </span>
      )}
      <MadeWithTailr className="bn-foot-made" />
    </footer>
  );
}

export function Frame(props: KitProps & { children: ReactNode }) {
  const { page, mode, onToggleMode, preview, children } = props;
  const [open, setOpen] = useState(false);
  return (
    <div className="bn" onPointerMove={spotlight}>
      <header className="bn-top">
        <div className="bn-wrap bn-top-in">
          <Brand {...props} />
          <Nav className="bn-nav" />
          <div className="bn-top-actions">
            <ModeAction
              mode={mode}
              onToggle={onToggleMode}
              className="bn-icon-btn"
            />
            <CvAction
              page={page}
              preview={preview}
              className="bn-btn bn-btn-ghost bn-btn-sm bn-top-cv"
            >
              Résumé
            </CvAction>
            <button
              type="button"
              className="bn-icon-btn bn-menu-btn"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-label={open ? "Close menu" : "Open menu"}
            >
              {open ? <X aria-hidden /> : <Menu aria-hidden />}
            </button>
          </div>
        </div>
        <AnimatePresence>
          {open && (
            <motion.div
              className="bn-menu"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <Nav className="bn-menu-nav" onNavigate={() => setOpen(false)} />
            </motion.div>
          )}
        </AnimatePresence>
      </header>
      <main className="bn-wrap bn-main">{children}</main>
      <div className="bn-wrap">
        <Footer {...props} />
      </div>
      <MobileBar
        {...props}
        hideAt="@3xl:hidden"
        bar="bn-mbar"
        primary="bn-mbar-primary"
        secondary="bn-mbar-secondary"
        menu="rounded-2xl"
      />
    </div>
  );
}
