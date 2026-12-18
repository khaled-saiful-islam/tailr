import { render, screen } from "@testing-library/react";
import { ProseText } from "../components/ProseText";

describe("text Tailr wrote for a piece", () => {
  it("shows inline code as code and leaves out citation marks", () => {
    const { container } = render(
      <p>
        <ProseText text="Create `evaluator.py` as the post shows [1]. Then run it [2, 3]." />
      </p>,
    );
    expect(screen.getByText("evaluator.py").tagName).toBe("CODE");
    expect(container).toHaveTextContent(
      "Create evaluator.py as the post shows. Then run it.",
    );
    expect(container.textContent).not.toContain("`");
    expect(container.textContent).not.toContain("[1]");
  });

  it("keeps brackets that aren't citations", () => {
    const { container } = render(
      <ProseText text="Use items[0] and [optional] flags." />,
    );
    expect(container).toHaveTextContent("Use items[0] and [optional] flags.");
  });
});
