import {
  editionSections,
  sectionOf,
  sourcesToday,
  sourceType,
} from "../sections";
import { post } from "./fixtures";

const titles = (sections: ReturnType<typeof editionSections>) =>
  sections.map((section) => [section.title, section.posts.map((p) => p.id)]);

describe("where a post came from", () => {
  it("names each kind of source in words", () => {
    expect(sourceType({ source_kind: "github" })).toBe("GitHub");
    expect(sourceType({ source_kind: "hf" })).toBe("Model hub");
    expect(sourceType({ source_kind: "arxiv" })).toBe("Research paper");
    expect(sourceType({ source_kind: "hn" })).toBe("Via Hacker News");
    expect(sourceType({ source_kind: "web" })).toBe("Web article");
  });

  it("tells a company's own blog from a publication writing about it", () => {
    expect(sourceType({ source_kind: "feed", official: true })).toBe(
      "Company blog",
    );
    expect(sourceType({ source_kind: "page", official: false })).toBe(
      "Publication",
    );
  });

  it("says less when the server doesn't say whether it's official, and nothing for an unknown kind", () => {
    expect(sourceType({ source_kind: "feed" })).toBe("Article");
    expect(sourceType({ source_kind: "pigeon" })).toBeNull();
  });
});

describe("which section a post sits in", () => {
  it("puts releases together, wherever they were found", () => {
    expect(sectionOf(post("a", { source_kind: "github" }))).toBe("releases");
    expect(sectionOf(post("a", { source_kind: "hf" }))).toBe("releases");
    expect(
      sectionOf(post("a", { source_kind: "web", label: "just_released" })),
    ).toBe("releases");
  });

  it("puts papers and cutting-edge work under research", () => {
    expect(sectionOf(post("a", { source_kind: "arxiv" }))).toBe("research");
    expect(
      sectionOf(
        post("a", {
          source_kind: "feed",
          official: true,
          label: "cutting_edge",
        }),
      ),
    ).toBe("research");
  });

  it("sorts the rest by the kind of site that told it", () => {
    expect(sectionOf(post("a", { official: true }))).toBe("labs");
    expect(sectionOf(post("a", { official: false }))).toBe("community");
    expect(sectionOf(post("a"))).toBe("blogs");
    expect(sectionOf(post("a", { source_kind: "web" }))).toBe("news");
    expect(sectionOf(post("a", { source_kind: "hn" }))).toBe("community");
  });
});

describe("today's sections", () => {
  const mix = [
    post("lab", { official: true }),
    post("paper", { source_kind: "arxiv" }),
    post("hn", { source_kind: "hn" }),
    post("release", { source_kind: "github" }),
    post("news", { source_kind: "web" }),
    post("lab2", { official: true, label: "hot" }),
  ];

  it("leads with the two top stories, then prints the sections in order", () => {
    expect(titles(editionSections(mix))).toEqual([
      ["Top stories", ["lab", "paper"]],
      ["New releases", ["release"]],
      ["From company and lab blogs", ["lab2"]],
      ["In the news", ["news"]],
      ["From the community", ["hn"]],
    ]);
    expect(editionSections(mix)[0]?.lead).toBe(true);
  });

  it("leads with big updates instead, when there are any", () => {
    const sections = editionSections([
      ...mix,
      post("big", { big: true, source_kind: "github" }),
    ]);
    expect(sections[0]).toMatchObject({ key: "big", title: "Big updates" });
    expect(sections[0]?.posts.map((p) => p.id)).toEqual(["big"]);
    expect(sections.find((s) => s.key === "research")?.posts).toHaveLength(1);
  });

  it("has no top stories in a short or filtered list", () => {
    expect(editionSections(mix.slice(0, 3))[0]?.key).toBe("labs");
    expect(editionSections(mix, { filtered: true })[0]?.key).toBe("releases");
  });

  it("keeps earlier posts in their sections after today's, never in the lead", () => {
    const earlier = [
      post("old-big", { big: true, source_kind: "github" }),
      post("old-news", { source_kind: "web" }),
    ];
    expect(titles(editionSections(mix, { earlier }))).toEqual([
      ["Top stories", ["lab", "paper"]],
      ["New releases", ["release", "old-big"]],
      ["From company and lab blogs", ["lab2"]],
      ["In the news", ["news", "old-news"]],
      ["From the community", ["hn"]],
    ]);
    // Nothing today yet: the earlier posts alone, still no lead.
    expect(titles(editionSections([], { earlier }))).toEqual([
      ["New releases", ["old-big"]],
      ["In the news", ["old-news"]],
    ]);
  });
});

describe("sources today", () => {
  it("counts posts per source, most first, with GitHub releases together", () => {
    expect(
      sourcesToday([
        post("a", { source_name: "Simon Willison", official: false }),
        post("b", {
          source_name: "openai/openai-python",
          source_kind: "github",
        }),
        post("c", {
          source_name: "langchain-ai/langgraph",
          source_kind: "github",
        }),
        post("d", { source_name: "Hugging Face", official: true }),
        post("e", { source_name: "Hugging Face", source_kind: "hf" }),
      ]),
    ).toEqual([
      { name: "GitHub", detail: "openai, langchain-ai", count: 2 },
      { name: "Hugging Face", detail: "Company blog, Model hub", count: 2 },
      { name: "Simon Willison", detail: "Publication", count: 1 },
    ]);
  });
});
