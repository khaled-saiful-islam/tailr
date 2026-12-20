import { render, screen, within } from "@testing-library/react";
import { AnswerText } from "../components/AnswerText";

const sources = [
  { number: 1, name: "Example Lab", url: "https://example.org/a" },
  { number: 2, name: "mistral.ai", url: "https://mistral.ai/news/nano" },
];

it("prints numbered and bulleted lists", () => {
  render(
    <AnswerText
      text={"To try it:\n1. Install it\n2. Run it\n\n- fast\n- small"}
      sources={sources}
    />,
  );
  expect(screen.getByText("To try it:").tagName).toBe("P");
  const [steps, points] = screen.getAllByRole("list");
  expect(
    within(steps!)
      .getAllByRole("listitem")
      .map((li) => li.textContent),
  ).toEqual(["Install it", "Run it"]);
  expect(steps!.tagName).toBe("OL");
  expect(within(points!).getAllByRole("listitem")).toHaveLength(2);
});

it("prints code blocks and inline code as code", () => {
  const { container } = render(
    <AnswerText
      text={"Run `ollama`:\n\n```bash\nollama run nano\n```"}
      sources={sources}
    />,
  );
  expect(container.querySelector("pre code")?.textContent).toBe(
    "ollama run nano",
  );
  expect(screen.getByText("ollama").tagName).toBe("CODE");
});

it("links citations to their sources", () => {
  render(
    <AnswerText
      text="It runs on a laptop [2]. Also [1, 2]."
      sources={sources}
    />,
  );
  const links = screen.getAllByRole("link", { name: /Source 2: mistral.ai/ });
  expect(links).toHaveLength(2);
  expect(links[0]).toHaveAttribute("href", "https://mistral.ai/news/nano");
  expect(links[0]).toHaveAttribute("target", "_blank");
  expect(links[0]).toHaveAttribute("rel", "noreferrer");
  expect(links[0]).toHaveTextContent("2");
  expect(
    screen.getByRole("link", { name: /Source 1: Example Lab/ }),
  ).toBeInTheDocument();
});

it("leaves a number with no source as it was", () => {
  render(<AnswerText text="See [7]." sources={sources} />);
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  expect(screen.getByText("See [7].")).toBeInTheDocument();
});

it("renders HTML as text and wraps long links", () => {
  const long = `https://example.org/${"x".repeat(180)}`;
  const { container } = render(
    <AnswerText
      text={`<img src=x onerror=alert(1)> and ${long}`}
      sources={sources}
    />,
  );
  expect(container.querySelector("img")).toBeNull();
  const paragraph = screen.getByText(/onerror=alert/);
  expect(paragraph.textContent).toContain("<img src=x onerror=alert(1)>");
  expect(paragraph.closest(".break-words")).not.toBeNull();
});

it("sets a mark right after its word", () => {
  const { container } = render(
    <AnswerText
      text="It responds faster [1]. Turn it up [1, 2]."
      sources={sources}
    />,
  );
  expect(container.textContent).toBe("It responds faster1. Turn it up12.");
});
