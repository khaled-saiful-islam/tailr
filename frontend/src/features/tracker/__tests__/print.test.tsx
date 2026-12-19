import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { StageTrack } from "../components/detail/StageTrack";
import { FolderRow } from "../components/FolderRow";
import { RubberStamp } from "../components/SentStamp";
import { StageSwatch } from "../components/StageSwatch";
import { inkOf } from "../stages";
import { app } from "./fixtures";

function renderIn(node: ReactNode) {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  );
}

const onMove = vi.fn();

describe("a row on the board", () => {
  it("names the company and place with a comma, never a middle dot", () => {
    renderIn(
      <FolderRow
        app={app("a", {
          job: {
            ...app("a").job,
            company: "Rimbun Retail",
            location: "Kuala Lumpur",
          },
        })}
        onMove={onMove}
      />,
    );
    expect(screen.getByText("Rimbun Retail, Kuala Lumpur")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("·");
  });

  it("puts a sticker on an application that's ready to send", () => {
    renderIn(
      <FolderRow
        app={app("a", { stage: "preparing", kit_status: "ready" })}
        onMove={onMove}
      />,
    );
    expect(screen.getByText("Ready to send")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Mark as sent/ }),
    ).toBeInTheDocument();
  });

  it("presses the date stamp on a sent one, and no sticker", () => {
    renderIn(
      <FolderRow
        app={app("a", {
          stage: "applied",
          applied_at: "2026-12-08T09:00:00Z",
        })}
        onMove={onMove}
      />,
    );
    expect(screen.getByText("Sent 8 Dec")).toHaveClass("date-stamp");
    expect(screen.queryByText("Ready to send")).not.toBeInTheDocument();
  });

  it("opens the application from its title", () => {
    renderIn(<FolderRow app={app("a1")} onMove={onMove} />);
    expect(screen.getByRole("link", { name: "AI Engineer" })).toHaveAttribute(
      "href",
      "/applications/a1",
    );
  });
});

describe("the stage swatch", () => {
  it("prints one halftone block per application, up to five", () => {
    const { container, rerender } = render(
      <StageSwatch stage="applied" count={2} />,
    );
    expect(container.querySelectorAll(".halftone")).toHaveLength(2);
    rerender(<StageSwatch stage="applied" count={9} />);
    expect(container.querySelectorAll(".halftone")).toHaveLength(5);
  });

  it("leaves an empty stage unprinted, and prints closed in grey", () => {
    const { container } = render(<StageSwatch stage="rejected" count={0} />);
    expect(container.querySelectorAll(".halftone")).toHaveLength(0);
    expect(container.firstElementChild).toHaveAttribute("data-stage", "closed");
    expect(inkOf("offer")).toBe("offer");
  });
});

describe("the rubber stamp", () => {
  it("prints a small word over the date, and lands only when asked", () => {
    const { rerender } = render(
      <RubberStamp word="Sent" iso="2026-12-08T09:00:00Z" />,
    );
    expect(screen.getByText("Sent")).toBeInTheDocument();
    expect(screen.getByText("8 Dec").parentElement).toHaveClass("rubber-stamp");
    expect(screen.getByText("8 Dec").parentElement).not.toHaveClass(
      "animate-stamp",
    );
    rerender(
      <RubberStamp word="Offer" iso="2026-12-08T09:00:00Z" pink landed />,
    );
    expect(screen.getByText("8 Dec").parentElement).toHaveClass(
      "rubber-stamp-pink",
      "animate-stamp",
    );
  });
});

describe("the stage track", () => {
  it("says where it stands, and keeps the way to change it", () => {
    renderIn(
      <StageTrack app={app("a", { stage: "applied" })} onMove={onMove} />,
    );
    expect(screen.getByText(/Stage: Applied, step 3 of 5/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Change stage" }),
    ).toBeInTheDocument();
  });

  it("names a closed application plainly", () => {
    renderIn(
      <StageTrack app={app("a", { stage: "rejected" })} onMove={onMove} />,
    );
    expect(screen.getByText("Stage: Not successful.")).toBeInTheDocument();
  });
});
