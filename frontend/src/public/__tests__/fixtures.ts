/** Public pages for template tests: a full one, a sparse one and a busy one. */
import type { PageExperience, PageProject, PublicPage } from "../types";

function project(index: number, overrides: Partial<PageProject> = {}) {
  const name = `Project ${String.fromCharCode(65 + index)} ${index + 1}`;
  return {
    id: `p${index}`,
    path: `project-${index}`,
    name,
    role: index % 2 ? "ML engineer" : "Tech lead",
    url: null,
    summary: `What ${name} did for the people who used it.`,
    bullets: [`${name} cut waiting time by ${10 + index}%.`],
    image_url: null,
    image_width: null,
    image_height: null,
    featured: index === 0,
    case: null,
    ...overrides,
  } satisfies PageProject;
}

function role(index: number): PageExperience {
  return {
    title: `Role title ${index + 1}`,
    company: `Company ${index + 1}`,
    location: "Kuala Lumpur",
    start: `${2024 - index * 2}-03`,
    end: index === 0 ? null : `${2026 - index * 2}-01`,
    current: index === 0,
    summary: null,
    bullets: [`Shipped thing ${index + 1} for 1,000 people.`],
  };
}

export const fullPage: PublicPage = {
  slug: "aina",
  url: "https://tailr.app/p/aina",
  template: "blueprint",
  appearance: "auto",
  name: "Nur Aina Rahman",
  headline: "Senior AI Engineer",
  summary: "AI engineer with 6 years of experience.",
  location: "Kuala Lumpur, Malaysia",
  photo_url: null,
  availability: "open",
  availability_note: "AI roles in KL or remote",
  has_contact: true,
  links: [
    { label: "LinkedIn", url: "https://www.linkedin.com/in/aina" },
    { label: "GitHub", url: "https://github.com/aina" },
  ],
  highlights: [
    {
      value: "40,000",
      label: "staff use the assistant I built",
      fact_id: null,
    },
    { value: "38%", label: "lower serving cost", fact_id: null },
  ],
  experiences: [role(0), role(1), role(2)],
  projects: [
    project(0, {
      case: {
        overview: "A RAG assistant that answers from policies.",
        role: "Tech lead",
        timeline: "2023 – 2024",
        team: "4 engineers",
        problem: "Staff searched documents for hours.",
        approach: ["Cite every answer.", "Start with one country."],
        outcome: "Answers 40,000 staff.",
        lessons: "Evaluation first.",
        tools: ["Python", "PostgreSQL"],
        gallery: [],
      },
    }),
    project(1),
    project(2),
  ],
  education: [
    {
      institution: "Universiti Malaya",
      qualification: "BSc Computer Science",
      field: "Artificial Intelligence",
      start_year: 2015,
      end_year: 2019,
      grade: "First Class Honours",
    },
  ],
  certifications: [
    {
      name: "AWS Machine Learning Specialty",
      issuer: "Amazon Web Services",
      year: 2022,
      url: null,
    },
  ],
  skills: [
    { category: "technical", names: ["Python", "Retrieval"] },
    { category: "tool", names: ["Kubernetes"] },
  ],
  languages: [
    { name: "English", proficiency: "fluent" },
    { name: "Bahasa Malaysia", proficiency: "native" },
  ],
  hidden_sections: [],
  cv_url: "/api/v1/public/cv/aina/cv.pdf",
  updated_at: "2026-12-16T10:10:51Z",
  hero_line: "I build AI that bank staff actually use.",
  about: ["I build retrieval systems.", "Next, I want to lead a team."],
  currently: "Building search for 40,000 staff",
  interests: ["Badminton", "Street food"],
  expertise: [
    {
      title: "Retrieval and RAG",
      description: "Assistants that answer from a company's documents.",
      tools: ["Python", "LangChain"],
    },
    { title: "Evaluation", description: "Nightly checks.", tools: [] },
  ],
  awards: [
    {
      title: "Innovation Award",
      issuer: "Selat Pay",
      year: 2024,
      detail: "For the policy assistant.",
    },
  ],
  testimonials: [
    {
      quote: "Aina turned a vague idea into a tool the whole bank uses.",
      name: "Wei Ling Tan",
      role: "Head of Data",
      relationship: "Managed Aina at Selat Pay",
    },
  ],
  layout: "one_page",
  contact_form: true,
  whatsapp_url: "https://wa.me/60123456789",
  form_token: "token",
};

/** Little to show: a name, a line, no projects, no roles. */
export const sparsePage: PublicPage = {
  ...fullPage,
  name: "Hafiz",
  headline: "Graduate",
  summary: null,
  location: null,
  availability: "not_looking",
  availability_note: null,
  has_contact: false,
  links: [],
  highlights: [],
  experiences: [],
  projects: [],
  education: [],
  certifications: [],
  skills: [],
  languages: [],
  cv_url: null,
  hero_line: null,
  about: [],
  currently: null,
  interests: [],
  expertise: [],
  awards: [],
  testimonials: [],
  contact_form: false,
  whatsapp_url: null,
};

/** A long career: 8 roles and 10 projects. */
export const busyPage: PublicPage = {
  ...fullPage,
  name: "Muhammad Hafizuddin bin Abdul Rahman",
  experiences: Array.from({ length: 8 }, (_, index) => role(index)),
  projects: Array.from({ length: 10 }, (_, index) => project(index)),
};
