import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrengthPanel } from "../components/StrengthPanel";
import type { StrengthOut } from "../types";

const check = (key: string, weight: number, done = false) => ({
  key,
  label: `Label ${key}`,
  hint: `Hint ${key}`,
  weight,
  done,
});

const strength = (checks: StrengthOut["checks"]): StrengthOut => ({
  score: 40,
  bullet_issues: [],
  checks,
});

const listed = () =>
  within(screen.getByRole("list", { name: "Things to add" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent ?? "");

describe("the things-to-add ticket", () => {
  it("lists the three worth the most first, so the ticket stays short", () => {
    render(
      <StrengthPanel
        strength={strength([
          check("a", 5),
          check("b", 15),
          check("c", 10),
          check("d", 5),
          check("e", 10),
          check("f", 5),
          check("g", 10, true),
        ])}
      />,
    );
    expect(screen.getByText("6 things to add")).toBeInTheDocument();
    expect(listed()).toHaveLength(3);
    expect(listed()[0]).toContain("Label b");
    expect(listed()[0]).toContain("+15");
  });

  it("shows the rest on request", async () => {
    render(
      <StrengthPanel
        strength={strength([
          check("a", 5),
          check("b", 15),
          check("c", 10),
          check("d", 5),
          check("e", 10),
        ])}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Show 2 more" }));
    expect(listed()).toHaveLength(5);
    expect(screen.getByRole("button", { name: "Show fewer" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("has no extra button when three or fewer are left", () => {
    render(
      <StrengthPanel strength={strength([check("a", 5), check("b", 15)])} />,
    );
    expect(listed()).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /more$/ })).toBeNull();
  });
});
