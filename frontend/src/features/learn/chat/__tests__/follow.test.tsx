import { act, render } from "@testing-library/react";
import { useFollowBottom } from "../follow";

const PAGE = 2000;
const VIEW = 800;
let grew: () => void = () => {};

class FakeResizeObserver {
  constructor(callback: () => void) {
    grew = callback;
  }
  observe() {}
  disconnect() {}
}

function Chat({ count }: { count: number }) {
  const follow = useFollowBottom(count);
  return <ol ref={follow} />;
}

function scrollAt(y: number) {
  Object.defineProperty(window, "scrollY", { configurable: true, value: y });
  window.dispatchEvent(new Event("scroll"));
}

let scrolled: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  Object.defineProperty(document.documentElement, "scrollHeight", {
    configurable: true,
    value: PAGE,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: VIEW,
  });
  scrollAt(0);
  scrolled = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  scrolled.mockRestore();
});

it("opens at the bottom of the chat", () => {
  render(<Chat count={2} />);
  expect(scrolled).toHaveBeenCalledWith({ top: PAGE, behavior: "auto" });
});

it("keeps the newest words in view while an answer is written", () => {
  render(<Chat count={1} />);
  scrollAt(PAGE - VIEW);
  scrolled.mockClear();
  act(() => grew());
  expect(scrolled).toHaveBeenCalledWith({ top: PAGE, behavior: "auto" });
});

it("stops following once you scroll up to read", () => {
  render(<Chat count={1} />);
  scrollAt(PAGE - VIEW);
  scrollAt(300);
  scrolled.mockClear();
  act(() => grew());
  expect(scrolled).not.toHaveBeenCalled();
});

it("follows again once you scroll back down to the bottom", () => {
  render(<Chat count={1} />);
  scrollAt(300);
  scrollAt(PAGE - VIEW);
  scrolled.mockClear();
  act(() => grew());
  expect(scrolled).toHaveBeenCalled();
});

it("a new question brings the bottom back into view", () => {
  const { rerender } = render(<Chat count={1} />);
  scrollAt(PAGE - VIEW);
  scrollAt(300);
  scrolled.mockClear();
  rerender(<Chat count={2} />);
  expect(scrolled).toHaveBeenCalledWith({ top: PAGE, behavior: "smooth" });
  act(() => grew());
  expect(scrolled).toHaveBeenCalledTimes(2);
});

it("a smooth scroll down on its way to the bottom doesn't stop the following", () => {
  const { rerender } = render(<Chat count={1} />);
  rerender(<Chat count={2} />);
  scrollAt(400); // part way down, still moving down
  scrolled.mockClear();
  act(() => grew());
  expect(scrolled).toHaveBeenCalled();
});
