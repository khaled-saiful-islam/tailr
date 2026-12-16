import { render, screen, within } from "@testing-library/react";
import { ReadingStatus } from "../components/ReadingStatus";
import { scanStage, stepLine } from "../reading";

describe("where a CV read is", () => {
  it("maps the import's status to a step", () => {
    expect(scanStage(undefined)).toBe("uploading");
    expect(scanStage("queued")).toBe("reading");
    expect(scanStage("reading")).toBe("reading");
    expect(scanStage("understanding")).toBe("understanding");
    expect(scanStage("ready")).toBe("done");
    expect(scanStage("applied")).toBe("done");
  });

  it("says the step in one line", () => {
    expect(stepLine("uploading")).toBe("Step 1 of 4: upload.");
    expect(stepLine("reading")).toBe("Step 2 of 4: read the text.");
    expect(stepLine("understanding")).toBe("Step 3 of 4: understand it.");
    expect(stepLine("done")).toBe("Done. Your CV is ready to check.");
  });
});

describe("ReadingStatus", () => {
  const states = () =>
    screen
      .getAllByRole("listitem")
      .map(
        (row) => row.textContent?.match(/, (done|in progress|waiting)/)?.[1],
      );

  it("marks earlier steps done, this one in progress, later ones waiting", () => {
    render(<ReadingStatus stage="understanding" />);
    expect(states()).toEqual(["done", "done", "in progress", "waiting"]);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Step 3 of 4: understand it.",
    );
  });

  it("marks every step done when the read is ready", () => {
    render(<ReadingStatus stage="done" />);
    expect(states()).toEqual(["done", "done", "done", "done"]);
  });

  it("warns that a scan needs a careful check", () => {
    render(<ReadingStatus stage="reading" scanned />);
    const list = screen.getByRole("list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText(/a little longer for a scan/)).toBeInTheDocument();
    expect(
      screen.getByText(/reading it like a person would/),
    ).toBeInTheDocument();
  });
});
