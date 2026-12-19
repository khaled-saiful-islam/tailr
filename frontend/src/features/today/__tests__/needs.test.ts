import { describe, expect, it } from "vitest";
import { app } from "@/features/tracker/__tests__/fixtures";
import { needsYou, type Need } from "@/features/tracker/next";
import {
  listWords,
  NEED_ACTION,
  needDetail,
  needStamp,
  needsSummary,
} from "../needs";
import { NOW, demoBoard } from "./fixtures";

const byCompany = (needs: Need[], company: string) =>
  needs.find((need) => need.app.job.company === company)!;

describe("what needs you, in Home's words", () => {
  const needs = needsYou(demoBoard(), NOW);

  it("puts follow-ups first, then interviews to report, then applications to send", () => {
    expect(needs.map((need) => need.kind)).toEqual([
      "follow_up",
      "outcome",
      "send",
    ]);
    expect(needs.map((need) => NEED_ACTION[need.kind])).toEqual([
      "Draft a note",
      "Add an update",
      "Check and send",
    ]);
  });

  it("stamps each with its date, and a ready application on the pink pad", () => {
    expect(needStamp(byCompany(needs, "Gajah Logistics"), NOW)).toEqual({
      small: "Applied",
      bold: "25 Sept",
      pink: false,
      boldFirst: false,
    });
    expect(needStamp(byCompany(needs, "Nusantara Telco"), NOW)).toMatchObject({
      small: "Interview",
      bold: "1 Oct",
    });
    expect(needStamp(byCompany(needs, "Teratai Bank"), NOW)).toEqual({
      small: "to send",
      bold: "Ready",
      pink: true,
      boldFirst: true,
    });
  });

  it("explains each in a line: the job, what happened, what Tailr can do", () => {
    expect(needDetail(byCompany(needs, "Gajah Logistics"), NOW)).toBe(
      "Lead Machine Learning Engineer. No reply since you applied on 25 September. Tailr can draft a short note.",
    );
    expect(needDetail(byCompany(needs, "Nusantara Telco"), NOW)).toBe(
      "Your technical interview for Machine Learning Engineer, Search was on Thursday. Tell Tailr what happened.",
    );
    expect(needDetail(byCompany(needs, "Teratai Bank"), NOW)).toBe(
      "Senior AI Engineer, 93% match. Your CV and cover letter are ready. Check them, apply on LinkedIn, then tell Tailr.",
    );
  });

  it("covers a call coming up and an interview without a date", () => {
    const [soon, date] = needsYou(
      [
        app("a", {
          stage: "interview",
          next_step: "Phone call",
          next_step_at: "2026-10-06T10:00:00",
          job: { ...app("a").job, company: "Bayu Labs", title: "NLP Engineer" },
        }),
        app("b", { stage: "interview" }),
      ],
      NOW,
    );
    expect(needStamp(soon!, NOW)).toEqual({
      small: "Tomorrow",
      bold: "6 Oct",
      pink: true,
      boldFirst: false,
    });
    expect(needDetail(soon!, NOW)).toBe(
      "NLP Engineer. Tomorrow at 10:00 am. Tailr reminds you the day before.",
    );
    expect(needStamp(date!, NOW).bold).toBe("No date");
    expect(needDetail(date!, NOW)).toContain("Add the date");
    expect(needsSummary([soon!, date!], NOW)).toBe(
      "Your phone call with Bayu Labs is tomorrow at 10:00 am, and one application needs a quick update from you.",
    );
  });

  it("sums several of a kind with words", () => {
    const sends = needsYou(
      ["a", "b"].map((id) =>
        app(id, { stage: "preparing", kit_status: "ready" }),
      ),
      NOW,
    );
    expect(needsSummary(sends, NOW)).toBe(
      "Two applications are ready to send.",
    );
    expect(listWords(["A", "B", "C"])).toBe("A, B and C");
  });
});
