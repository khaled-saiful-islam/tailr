import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { learnKeys } from "@/features/learn/api";
import { edition, post } from "@/features/learn/__tests__/fixtures";
import {
  fakeServer,
  renderWithClient,
  testClient,
} from "@/features/learn/__tests__/helpers";
import { NewInLearn } from "../NewInLearn";

const ready = {
  state: "ready",
  total: 20,
  unseen: 2,
  unread: 19,
  posts: [
    post("a", {
      title: "Expanding our safeguards",
      source_name: "Anthropic",
      label: "cutting_edge",
      why: "Because you follow Recommendation systems",
      read: true,
    }),
    post("b", { title: "Muse Glimmer 1.5", label: "just_released" }),
    post("c", { title: "A math breakthrough" }),
  ],
};

afterEach(() => vi.unstubAllGlobals());

describe("Learn on Home", () => {
  it("counts today's posts and prints the top story with its source, label and why", async () => {
    fakeServer({ "GET /news": { body: ready } });
    renderWithClient(<NewInLearn />);
    expect(
      await screen.findByText("20 posts today, 19 unread."),
    ).toBeInTheDocument();
    const section = screen.getByRole("region", { name: "Daily Read" });
    const top = within(section).getByRole("article", {
      name: /Expanding our safeguards/,
    });
    expect(within(top).getByText("Anthropic")).toBeInTheDocument();
    expect(within(top).getByText("Cutting edge")).toHaveAttribute(
      "data-mark",
      "cutting_edge",
    );
    expect(within(top).getByText("Read")).toBeInTheDocument();
    expect(within(top).getByText("Why you")).toBeInTheDocument();
    expect(
      within(top).getByRole("link", { name: /Expanding our safeguards/ }),
    ).toHaveAttribute("target", "_blank");
    expect(within(section).getAllByRole("listitem")).toHaveLength(2);
    expect(
      within(section).getByRole("link", { name: "Read today's edition" }),
    ).toHaveAttribute("href", "/daily-read");
  });

  it("marks a post read when its original opens", async () => {
    const server = fakeServer({
      "GET /news": { body: ready },
      "POST /posts/b/read": { status: 204 },
    });
    renderWithClient(<NewInLearn />);
    const link = await screen.findByRole("link", { name: /Muse Glimmer 1.5/ });
    link.addEventListener("click", (event) => event.preventDefault());
    await userEvent.click(link);
    expect(server.count("POST /posts/b/read")).toBe(1);
  });

  it("says who the edition is for when Daily Read already has it, without fetching it", async () => {
    const server = fakeServer({ "GET /news": { body: ready } });
    const client = testClient();
    client.setQueryData(
      learnKeys.today,
      edition({ picked_for: "an AI engineer" }),
    );
    renderWithClient(<NewInLearn />, client);
    expect(
      await screen.findByText(
        "20 posts today, 19 unread. Picked for an AI engineer.",
      ),
    ).toBeInTheDocument();
    expect(server.calls.map((call) => call.path)).toEqual(["/news"]);
  });

  it("tells a new account the posts come from its CV", async () => {
    fakeServer({ "GET /news": { body: ready } });
    renderWithClient(<NewInLearn firstDay />);
    expect(
      await screen.findByText(
        "Ready from day one: 20 posts picked from the skills on your CV.",
      ),
    ).toBeInTheDocument();
  });

  it.each([
    ["building", "Putting today's edition together", "Open Daily Read"],
    ["failed", "couldn't put today's edition together", "Open Daily Read"],
    ["needs_setup", "Tell Tailr what you do", "Set up Daily Read"],
    ["empty", "Nothing worth your time today", "Open Daily Read"],
  ])(
    "never leaves a blank while Daily Read is %s",
    async (state, line, action) => {
      fakeServer({
        "GET /news": {
          body: { state, total: 0, unseen: 0, unread: 0, posts: [] },
        },
      });
      renderWithClient(<NewInLearn />);
      expect(await screen.findByText(new RegExp(line))).toBeInTheDocument();
      expect(screen.getByRole("link", { name: action })).toHaveAttribute(
        "href",
        "/daily-read",
      );
    },
  );

  it("offers to try again when the edition can't load", async () => {
    fakeServer({ "GET /news": { status: 500 } });
    renderWithClient(<NewInLearn />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Tailr couldn't load today's edition.",
    );
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });
});
