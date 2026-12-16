import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { SetupNext } from "@/features/profile/components/SetupNext";
import { SetupView } from "../SetupView";

const me = vi.hoisted(() => ({ step: "import" }));

vi.mock("@/features/auth/api", () => ({
  useMe: () => ({ data: { onboarding_step: me.step } }),
}));

function renderIn(node: React.ReactNode) {
  return render(<MemoryRouter>{node}</MemoryRouter>);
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
