import { screen } from "@testing-library/react";
import {
  fakeServer,
  renderWithClient,
} from "@/features/learn/__tests__/helpers";
import { SetupNext } from "@/features/profile/components/SetupNext";
import { SetupView } from "../SetupView";

const me = vi.hoisted(() => ({ step: "import" }));

vi.mock("@/features/auth/api", () => ({
  useMe: () => ({ data: { onboarding_step: me.step } }),
}));

// Home's Daily Read section asks for today's news; it has nothing to say in these tests.
beforeEach(() =>
  fakeServer({
    "GET /news": {
      body: { state: "building", total: 0, unseen: 0, unread: 0, posts: [] },
    },
  }),
);
afterEach(() => vi.unstubAllGlobals());

function renderIn(node: React.ReactNode) {
  return renderWithClient(node);
}

const stepLink = (name: RegExp) => screen.getByRole("link", { name });

describe("Home's setup steps", () => {
  it("opens each step's page, even the ones for later", () => {
    me.step = "import";
    renderIn(<SetupView />);
    expect(stepLink(/Add your CV/)).toHaveAttribute("href", "/profile/import");
    expect(stepLink(/Tell Tailr what job you want/)).toHaveAttribute(
      "href",
      "/preferences",
    );
    expect(stepLink(/See your jobs/)).toHaveAttribute("href", "/jobs");
  });

  it("sends a finished CV step to the profile, to change it", () => {
    me.step = "radar";
    renderIn(<SetupView />);
    expect(stepLink(/Step 1, done/)).toHaveAttribute("href", "/profile");
  });

  it("puts the next step under the headline", () => {
    me.step = "import";
    renderIn(<SetupView />);
    expect(
      // jsdom spaces the highlighted words apart in the name; a browser doesn't.
      screen.getByRole("heading", {
        level: 1,
        name: /Let's find your first jobs/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Upload your CV" }),
    ).toHaveAttribute("href", "/profile/import");
    expect(screen.getByText("0 of 3 done.")).toBeInTheDocument();
  });

  it("moves on to the search once the CV is in", () => {
    me.step = "radar";
    renderIn(<SetupView />);
    expect(
      screen.getByRole("link", { name: "Set up your search" }),
    ).toHaveAttribute("href", "/preferences");
    expect(screen.getByText("1 of 3 done.")).toBeInTheDocument();
  });

  it("offers a way in without a CV", () => {
    me.step = "import";
    renderIn(<SetupView />);
    expect(
      screen.getByRole("link", { name: "No CV? Type it in" }),
    ).toHaveAttribute("href", "/profile");
  });
});

describe("the profile's next step while setting up", () => {
  it("points to the search once the profile is in", () => {
    me.step = "radar";
    renderIn(<SetupNext />);
    expect(
      screen.getByRole("link", { name: "Set up your search" }),
    ).toHaveAttribute("href", "/preferences");
  });

  it("stays out of the way before the profile and after setup", () => {
    for (const step of ["import", "review", "done"]) {
      me.step = step;
      const { container, unmount } = renderIn(<SetupNext />);
      expect(container).toBeEmptyDOMElement();
      unmount();
    }
  });
});
