import { screen, within } from "@testing-library/react";
import { post } from "@/features/learn/__tests__/fixtures";
import {
  fakeServer,
  renderWithClient,
} from "@/features/learn/__tests__/helpers";
import { NewInLearn } from "../NewInLearn";

function news(body: object) {
  fakeServer({ "GET /news": { body } });
  renderWithClient(<NewInLearn />);
}

afterEach(() => vi.unstubAllGlobals());

describe("Home's sign of Learn", () => {
  it("shows what's new since Learn was last opened, each with its label", async () => {
    news({
      state: "ready",
      total: 12,
      unseen: 2,
      posts: [
        post("a", { title: "Fresh one", label: "hot", new: true }),
        post("b", { title: "Older one", label: "worth_learning" }),
      ],
    });
    const panel = await screen.findByRole("region", { name: /New in Learn/ });
    expect(
      within(panel).getByRole("heading", { name: "New in Learn 2" }),
    ).toBeInTheDocument();
    const [first, second] = within(panel).getAllByRole("listitem");
    expect(first).toHaveAttribute("data-mark", "hot");
    expect(within(first!).getByText("Hot right now")).toBeInTheDocument();
    expect(within(first!).getByText("New")).toBeInTheDocument();
    expect(within(second!).queryByText("New")).not.toBeInTheDocument();
    expect(
      within(panel).getByRole("link", { name: "Open Learn" }),
    ).toHaveAttribute("href", "/learn");
    expect(
      within(panel).getByText("12 things for you in today's edition."),
    ).toBeInTheDocument();
  });

  it("shows today's top posts once everything has been seen", async () => {
    news({ state: "ready", total: 1, unseen: 0, posts: [post("a")] });
    expect(
      await screen.findByRole("heading", { name: "Today in Learn 1" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/things for you/)).not.toBeInTheDocument();
  });

  it.each(["building", "needs_setup", "empty"])(
    "stays out of the way while Learn is %s",
    async (state) => {
      const { container } = (() => {
        fakeServer({
          "GET /news": { body: { state, total: 0, unseen: 0, posts: [] } },
        });
        return renderWithClient(<NewInLearn />);
      })();
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(container).toBeEmptyDOMElement();
    },
  );
});
