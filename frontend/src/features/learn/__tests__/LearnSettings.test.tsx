import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LearnPage } from "../LearnPage";
import { edition, settings } from "./fixtures";
import { fakeServer, renderWithClient } from "./helpers";

const toast = vi.hoisted(() =>
  Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
);
vi.mock("sonner", () => ({ toast }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const GROUPS = [
  { key: "nursing", label: "Nursing" },
  { key: "data", label: "Data and AI" },
  { key: "teaching", label: "Teaching" },
];

async function openSettings(
  own = settings(),
  routes: Record<string, object> = {},
) {
  const user = userEvent.setup();
  const server = fakeServer({
    "GET /today": { body: edition({ settings: own }) },
    "GET /saved": { body: { posts: [] } },
    "GET /groups": { body: GROUPS },
    "GET /earlier": { body: { posts: [], next: null } },
    ...routes,
  });
  renderWithClient(<LearnPage />);
  // The edition's ticket and the side both offer it; both open the same panel.
  const [toggle, side] = await screen.findAllByRole("button", {
    name: /Daily Read settings/,
  });
  if (!toggle || !side)
    throw new Error("Expected two ways into Daily Read settings");
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(side).toHaveAttribute(
    "aria-controls",
    toggle.getAttribute("aria-controls"),
  );
  await user.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  const panel = screen.getByRole("region", { name: "What you see" });
  await waitFor(() =>
    expect(within(panel).getByLabelText("The work you want")).toBeEnabled(),
  );
  return { user, server, panel, toggle };
}

describe("changing what you see", () => {
  it("starts from the current settings and says when Tailr guessed", async () => {
    const { panel } = await openSettings(
      settings({ depth_guessed: true, groups_guessed: true }),
    );
    expect(
      within(panel).getByRole("radio", { name: "Using AI at work" }),
    ).toHaveAttribute("aria-checked", "true");
    expect(
      within(panel).getByRole("radio", { name: "English" }),
    ).toHaveAttribute("aria-checked", "true");
    expect(within(panel).getByText("spreadsheets")).toBeInTheDocument();
    expect(
      within(panel).getByText(/Tailr guessed this from your CV/),
    ).toBeInTheDocument();
    expect(
      within(panel).getByText(/Tailr guessed these from your CV/),
    ).toBeInTheDocument();
    expect(within(panel).getByLabelText("The work you want")).toHaveValue(
      "nursing",
    );
    expect(
      within(panel).getByRole("button", { name: "Save changes" }),
    ).toBeDisabled();
  });

  it("saves depth, language, topics and fields together", async () => {
    const saved = settings({
      depth: "building",
      language: "ms",
      topics: ["spreadsheets", "rotas"],
      groups: [
        { key: "data", label: "Data and AI" },
        { key: "nursing", label: "Nursing" },
      ],
    });
    const { user, server, panel } = await openSettings(settings(), {
      "PUT /settings": { body: saved },
    });
    await user.click(
      within(panel).getByRole("radio", { name: "Building with AI" }),
    );
    await user.click(
      within(panel).getByRole("radio", { name: "Bahasa Malaysia" }),
    );
    await user.type(within(panel).getByLabelText("Topics"), "rotas{Enter}");
    await user.selectOptions(
      within(panel).getByLabelText("The work you want"),
      "data",
    );
    const now = within(panel).getByLabelText("Your current work (optional)");
    expect(
      within(now).queryByRole("option", { name: "Data and AI" }),
    ).not.toBeInTheDocument();
    await user.selectOptions(now, "nursing");

    await user.click(
      within(panel).getByRole("button", { name: "Save changes" }),
    );
    await waitFor(() =>
      expect(server.calls.at(-1)).toEqual({
        method: "PUT",
        path: "/settings",
        body: {
          depth: "building",
          language: "ms",
          topics: ["spreadsheets", "rotas"],
          groups: ["data", "nursing"],
        },
      }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "What you see" }),
      ).not.toBeInTheDocument(),
    );
    expect(toast.success).toHaveBeenCalledWith("Saved", {
      description: "You'll see the change from the next edition.",
    });
  });

  it("keeps a single field when the second is the same as the first", async () => {
    const { user, server, panel } = await openSettings(
      settings({
        groups: [
          { key: "nursing", label: "Nursing" },
          { key: "data", label: "Data and AI" },
        ],
      }),
      { "PUT /settings": { body: settings() } },
    );
    await user.selectOptions(
      within(panel).getByLabelText("The work you want"),
      "data",
    );
    await user.click(
      within(panel).getByRole("button", { name: "Save changes" }),
    );
    await waitFor(() =>
      expect(server.calls.at(-1)?.body).toMatchObject({ groups: ["data"] }),
    );
  });

  it("asks for shorter topics before saving", async () => {
    const { user, server, panel } = await openSettings();
    await user.type(
      within(panel).getByLabelText("Topics"),
      "a topic that is far too long to be a single useful topic{Enter}",
    );
    await user.click(
      within(panel).getByRole("button", { name: "Save changes" }),
    );
    expect(within(panel).getByRole("alert")).toHaveTextContent(
      /Keep each topic under 40 letters/,
    );
    expect(server.count("PUT /settings")).toBe(0);
  });

  it("shows the server's reason when it can't save", async () => {
    const { user, panel } = await openSettings(settings(), {
      "PUT /settings": {
        status: 422,
        body: {
          error: { code: "invalid", message: "Pick one or two fields." },
        },
      },
    });
    await user.click(within(panel).getByRole("radio", { name: "New to AI" }));
    await user.click(
      within(panel).getByRole("button", { name: "Save changes" }),
    );
    expect(await within(panel).findByRole("alert")).toHaveTextContent(
      "Pick one or two fields.",
    );
  });

  it("says when the list of fields can't load", async () => {
    const user = userEvent.setup();
    fakeServer({
      "GET /today": { body: edition() },
      "GET /saved": { body: { posts: [] } },
      "GET /earlier": { body: { posts: [], next: null } },
    });
    renderWithClient(<LearnPage />);
    const [toggle] = await screen.findAllByRole("button", {
      name: /Daily Read settings/,
    });
    await user.click(toggle!);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't load the list of fields.",
    );
  });

  it("closes without saving on Cancel", async () => {
    const { user, server, panel, toggle } = await openSettings();
    await user.click(within(panel).getByRole("radio", { name: "New to AI" }));
    await user.click(within(panel).getByRole("button", { name: "Cancel" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(server.count("PUT /settings")).toBe(0);
  });
});
