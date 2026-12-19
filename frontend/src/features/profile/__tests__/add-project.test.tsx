import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AddProjectButton } from "../components/AddProjectButton";

/** The switch measures itself; jsdom has nothing to measure with. */
beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterAll(() => vi.unstubAllGlobals());

describe("adding a project from My CV or My website", () => {
  it("asks for the essentials and hands them over, ongoing or finished", async () => {
    const onAdd = vi.fn(() => Promise.resolve());
    render(<AddProjectButton onAdd={onAdd} />);

    await userEvent.click(
      screen.getByRole("button", { name: "Add a project" }),
    );
    await userEvent.type(
      screen.getByLabelText("Project name"),
      "Jawi transliterator",
    );
    await userEvent.type(screen.getByLabelText("Your role"), "Solo builder");
    await userEvent.type(screen.getByLabelText("Link"), "github.com/aina/jawi");
    await userEvent.click(
      screen.getByRole("switch", { name: "I'm still working on it" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Add project" }));

    expect(onAdd).toHaveBeenCalledWith({
      name: "Jawi transliterator",
      role: "Solo builder",
      url: "github.com/aina/jawi",
      summary: null,
      ongoing: true,
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("needs a name before it adds anything", async () => {
    const onAdd = vi.fn(() => Promise.resolve());
    render(<AddProjectButton onAdd={onAdd} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Add a project" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Add project" }));
    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.getByText("Give the project a name.")).toBeInTheDocument();
  });

  it("stays open and says why when saving fails", async () => {
    const onAdd = vi.fn(() => Promise.reject(new Error("Couldn't save.")));
    render(<AddProjectButton onAdd={onAdd} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Add a project" }),
    );
    await userEvent.type(screen.getByLabelText("Project name"), "Jawi");
    await userEvent.click(screen.getByRole("button", { name: "Add project" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't save.",
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
