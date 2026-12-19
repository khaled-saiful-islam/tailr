import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PreviewOut } from "../api";
import { PreviewLine } from "../components/PreviewLine";

const preview = {
  searched_at: new Date().toISOString(),
  searches: [],
  found: 26,
  matching: 2,
  dropped: { too_old: 20, salary: 4, duplicate: 0 },
  sources: [],
  samples: [],
} as unknown as PreviewOut;

function show(props: Partial<Parameters<typeof PreviewLine>[0]> = {}) {
  const onRescan = vi.fn();
  render(
    <PreviewLine
      preview={preview}
      scanning={false}
      error={null}
      freshness={7}
      hasRoles
      outdated={false}
      onRescan={onRescan}
      {...props}
    />,
  );
  return {
    onRescan,
    region: screen.getByRole("region", { name: "Quick check" }),
  };
}

describe("the quick check", () => {
  it("prints about how many recent jobs fit, out of how many", () => {
    const { region } = show();
    expect(region).toHaveTextContent("About 2 recent jobs fit these settings");
    expect(region).toHaveTextContent("Out of 26 posted in the last week.");
  });

  it("explains on request why the rest were left out", async () => {
    const user = userEvent.setup();
    const { region } = show();
    await user.click(
      within(region).getByRole("button", { name: "Why 24 were left out" }),
    );
    expect(region).toHaveTextContent("20 were posted too long ago");
    expect(region).toHaveTextContent("4 paid below your minimum");
  });

  it("checks again when asked, but not without a job title", async () => {
    const user = userEvent.setup();
    const { onRescan, region } = show();
    await user.click(
      within(region).getByRole("button", { name: "Check again" }),
    );
    expect(onRescan).toHaveBeenCalledOnce();
  });

  it("asks for a job title first", () => {
    const { region } = show({ hasRoles: false, preview: undefined });
    expect(region).toHaveTextContent("Add a job title");
    expect(
      within(region).getByRole("button", { name: "Check" }),
    ).toBeDisabled();
  });
});
