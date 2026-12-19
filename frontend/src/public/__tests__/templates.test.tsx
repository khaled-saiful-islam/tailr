import { describe, expect, it } from "vitest";
import { TEMPLATE_CHOICES } from "@/features/public-page/templates";
import { TEMPLATE_KEYS } from "../templates/registry";

describe("the template registry", () => {
  it("has exactly the six designs", () => {
    expect([...TEMPLATE_KEYS].sort()).toEqual([
      "bento",
      "blueprint",
      "parallax",
      "poster",
      "stamp",
      "terminal",
    ]);
    for (const removed of ["majolica", "breezeblock", "broadsheet", "salon"]) {
      expect(TEMPLATE_KEYS).not.toContain(removed);
    }
  });

  it("offers every design in the picker, each with a name and an idea", () => {
    expect(TEMPLATE_CHOICES.map((choice) => choice.key).sort()).toEqual(
      [...TEMPLATE_KEYS].sort(),
    );
    for (const choice of TEMPLATE_CHOICES) {
      expect(choice.name).not.toBe("");
      expect(choice.idea).not.toBe("");
    }
  });

  it("describes the three new designs in the picker", () => {
    const named = Object.fromEntries(
      TEMPLATE_CHOICES.map((choice) => [
        choice.key,
        [choice.name, choice.idea],
      ]),
    );
    expect(named.bento).toEqual([
      "Bento",
      "Who you are at a glance, in tiles: role, stack, projects and numbers.",
    ]);
    expect(named.terminal).toEqual([
      "Terminal",
      "A code editor for developers, with a plain view for everyone else.",
    ]);
    expect(named.parallax).toEqual([
      "Parallax",
      "A cinematic one-page scroll with your story in layers.",
    ]);
  });
});
