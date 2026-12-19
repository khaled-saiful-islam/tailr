import type { PortfolioKit } from "../../portfolio/PortfolioSite";
import "./parallax.css";
import "./hero.css";
import "./scenes.css";
import "./about.css";
import "./work.css";
import "./contact.css";
import { Contact } from "./contact";
import { Frame } from "./Frame";
import { Hero } from "./hero";
import { Project } from "./Project";
import { About } from "./about";
import { Achievements, Expertise, Testimonials } from "./sections";
import { Timeline } from "./timeline";
import { Work } from "./work";

/** Parallax: a cinematic one-page scroll with your story in layers. */
export const parallax: PortfolioKit = {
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
