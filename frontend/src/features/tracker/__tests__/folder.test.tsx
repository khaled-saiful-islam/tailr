import { render, screen } from "@testing-library/react";
import { SentStamp } from "../components/SentStamp";
import { sentOn } from "../dates";
import { folderLede } from "../next";
import { isSending, NEXT_MOVE } from "../stages";
import { app } from "./fixtures";

describe("the one move forward", () => {
  it("words each step for the button that takes it", () => {
    expect(NEXT_MOVE.saved).toEqual({
      to: "preparing",
      label: "Start preparing",
    });
    expect(NEXT_MOVE.preparing).toEqual({
      to: "applied",
      label: "Mark as sent",
    });
    expect(NEXT_MOVE.applied).toEqual({
      to: "interview",
      label: "Got an interview",
    });
    expect(NEXT_MOVE.interview).toEqual({ to: "offer", label: "Got an offer" });
  });

  it("has nowhere to go from an offer or a closed application", () => {
    expect(NEXT_MOVE.offer).toBeUndefined();
    expect(NEXT_MOVE.rejected).toBeUndefined();
  });

  it("counts as sending only when it reaches Applied from before it", () => {
    expect(isSending("saved", "applied")).toBe(true);
    expect(isSending("preparing", "applied")).toBe(true);
    expect(isSending("interview", "applied")).toBe(false);
    expect(isSending("rejected", "applied")).toBe(false);
    expect(isSending("preparing", "interview")).toBe(false);
    expect(isSending("applied", "applied")).toBe(false);
  });
});

describe("folderLede", () => {
  const items = [
    app("a"),
    app("b", { stage: "applied" }),
    app("c", { stage: "rejected" }),
  ];

  it("leads with the week's goal, then what's in progress", () => {
    expect(folderLede(items, { done: 1, target: 5 })).toBe(
      "1 of 5 sent this week, 2 in progress.",
    );
  });

  it("says what's in progress when there's no goal", () => {
    expect(folderLede(items, null)).toBe("2 in progress.");
  });

  it("doesn't count closed applications as in progress", () => {
    expect(folderLede([app("c", { stage: "rejected" })], null)).toBe(
      "Nothing in progress.",
    );
  });
});

describe("the date stamp", () => {
  it("uses the stored date, or today when it was marked sent just now", () => {
    const stored = app("a", { applied_at: "2026-12-09T09:00:00Z" });
    expect(sentOn(stored, true)).toBe("2026-12-09T09:00:00Z");
    const moved = app("b", { stage_changed_at: "2026-10-01T08:00:00Z" });
    expect(sentOn(moved, false)).toBe("2026-10-01T08:00:00Z");
    expect(sentOn(moved, true).slice(0, 10)).toBe(
      new Date().toISOString().slice(0, 10),
    );
  });

  it("lands (animates) only when it was just marked sent", () => {
    const { rerender } = render(<SentStamp iso="2026-12-09T09:00:00Z" />);
    const stamp = screen.getByText("Sent 9 Dec");
    expect(stamp).toHaveClass("date-stamp");
    expect(stamp).not.toHaveClass("animate-stamp");
    rerender(<SentStamp iso="2026-12-09T09:00:00Z" landed />);
    expect(screen.getByText("Sent 9 Dec")).toHaveClass("animate-stamp");
  });
});
