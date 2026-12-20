import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { Moved } from "../Moved";

function Here() {
  const { pathname, search } = useLocation();
  return <p>{`${pathname}${search}`}</p>;
}

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/learn" element={<Moved to="/daily-read" />} />
        <Route
          path="/learn/:postId/:kind"
          element={<Moved to="/daily-read/:postId/:kind" />}
        />
        <Route path="/daily-read/*" element={<Here />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Learn, now Daily Read", () => {
  it("sends the old address to the new one", async () => {
    open("/learn");
    expect(await screen.findByText("/daily-read")).toBeInTheDocument();
  });

  it("keeps an explainer's post and its query on the way", async () => {
    open("/learn/abc/explainer?from=note");
    expect(
      await screen.findByText("/daily-read/abc/explainer?from=note"),
    ).toBeInTheDocument();
  });
});
