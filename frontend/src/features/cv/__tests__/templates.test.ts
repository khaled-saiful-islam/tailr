import { describe, expect, it } from "vitest";
import { TEMPLATES } from "../api";

describe("TEMPLATES", () => {
  it("lists the six designs the API accepts, in the picker's order", () => {
    expect(TEMPLATES.map((t) => t.key)).toEqual([
      "meridian",
      "ledger",
      "recital",
      "broadsheet",
      "awesome",
      "pragmatic",
    ]);
  });

  it("gives every design a name and a one-line note", () => {
    for (const template of TEMPLATES) {
      expect(template.name).toMatch(/^[A-Z][a-z]+$/);
      expect(template.note.length).toBeGreaterThan(20);
      expect(template.note).toMatch(/\.$/);
    }
  });
});
