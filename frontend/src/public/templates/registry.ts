/** Every website design, loaded only when a page uses it. */
import type { PortfolioKit } from "../portfolio/PortfolioSite";
import type { TemplateKey } from "../types";

export const TEMPLATE_KITS: Record<TemplateKey, () => Promise<PortfolioKit>> = {
  blueprint: () => import("./blueprint").then((m) => m.blueprint),
  poster: () => import("./poster").then((m) => m.poster),
  stamp: () => import("./stamp").then((m) => m.stamp),
  bento: () => import("./bento").then((m) => m.bento),
  terminal: () => import("./terminal").then((m) => m.terminal),
  parallax: () => import("./parallax").then((m) => m.parallax),
};

export const TEMPLATE_KEYS = Object.keys(TEMPLATE_KITS) as TemplateKey[];
