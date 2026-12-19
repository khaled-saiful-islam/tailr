import type { PortfolioKit } from "../../portfolio/PortfolioSite";
import "./terminal.css";
import "./files.css";
import "./views.css";
import { Contact } from "./contact";
import { Frame } from "./Frame";
import { Hero } from "./hero";
import { Project } from "./Project";
import { About, Achievements, Expertise, Testimonials } from "./sections";
import { Timeline } from "./timeline";
import { Work } from "./work";

/**
 * Terminal: the portfolio as a code editor, for developers. A Normal view turns it
 * into a plain page for everyone else, and phones open in it.
 */
export const terminal: PortfolioKit = {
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
