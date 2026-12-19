import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PortfolioSite } from "../portfolio/PortfolioSite";
import { TEMPLATE_KEYS, TEMPLATE_KITS } from "../templates/registry";
import type { PublicPage } from "../types";
import { fullPage } from "./fixtures";

/** What jsdom lacks and the templates use: media queries, observers, animations. */
beforeAll(() => {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
      }) as unknown as MediaQueryList,
  );
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  vi.stubGlobal("ResizeObserver", Observer);
  vi.stubGlobal("IntersectionObserver", Observer);
  window.scrollTo = () => {};
});

const PHOTO = "https://tailr.test/api/v1/public/images/photo-1";

async function show(key: (typeof TEMPLATE_KEYS)[number], page: PublicPage) {
  const kit = await TEMPLATE_KITS[key]();
  return render(
    <PortfolioSite
      kit={kit}
      page={page}
      mode="light"
      onToggleMode={() => {}}
      preview
    />,
  );
}

/** Every website design shows the person's photo when they've added one. */
describe.each(TEMPLATE_KEYS)("the %s design", (key) => {
  it("shows the profile photo", async () => {
    const { container } = await show(key, { ...fullPage, photo_url: PHOTO });
    const photos = [...container.querySelectorAll("img")].filter(
      (img) => img.getAttribute("src") === PHOTO,
    );
    expect(photos.length).toBeGreaterThan(0);
  });

  it("still introduces the person without a photo", async () => {
    const { container } = await show(key, { ...fullPage, photo_url: null });
    expect(container.querySelector('img[src=""]')).toBeNull();
    expect(screen.getAllByText(fullPage.name).length).toBeGreaterThan(0);
  });
});
