import type { PortfolioKit } from "../../portfolio/PortfolioSite";
import "./bento.css";
import "./sections.css";
import "./responsive.css";
import { Frame } from "./Frame";
import { Hero } from "./hero";
import { Project } from "./Project";
import {
  About,
  Achievements,
  Contact,
  Expertise,
  Testimonials,
} from "./sections";
import { Timeline } from "./timeline";
import { Work } from "./work";

/** Bento: who you are at a glance, in tiles. For product, engineering and generalists. */
export const bento: PortfolioKit = {
  Frame,
  Hero,
  About,
  Expertise,
  Achievements,
  Work,
  Timeline,
  Testimonials,
  Contact,
  Project,
};
