import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { learnKeys, useMarkRead } from "../api";
import type { Edition } from "../types";
import { edition, post } from "./fixtures";
import { fakeServer, testClient } from "./helpers";

afterEach(() => vi.unstubAllGlobals());

function setup(today: Edition) {
  const client = testClient();
  client.setQueryData(learnKeys.today, today);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useMarkRead(), { wrapper });
  const posts = () => client.getQueryData<Edition>(learnKeys.today)!.posts;
  return { client, result, posts };
}

describe("marking a post read", () => {
  it("shows the mark at once", async () => {
    fakeServer({ "POST /posts/a/read": { status: 204 } });
    const { result, posts } = setup(edition({ posts: [post("a")] }));
    act(() => result.current.mutate("a"));
    expect(posts()[0]!.read).toBe(true);
  });

  it("takes back only the mark when the server says no", async () => {
    fakeServer({ "POST /posts/a/read": { status: 500 } });
    const { client, result, posts } = setup(edition({ posts: [post("a")] }));
    act(() => result.current.mutate("a"));
    // Saved while the read mark was on its way.
    client.setQueryData<Edition>(learnKeys.today, (today) => ({
      ...today!,
      posts: today!.posts.map((p) => ({ ...p, saved: true })),
    }));
    await waitFor(() => expect(posts()[0]!.read).toBe(false));
    expect(posts()[0]!.saved).toBe(true);
  });

  it("doesn't ask again for a post this page knows is read", () => {
    const server = fakeServer({ "POST /posts/a/read": { status: 204 } });
    const { result } = setup(edition({ posts: [post("a", { read: true })] }));
    act(() => result.current.mutate("a"));
    expect(server.count("POST /posts/a/read")).toBe(0);
  });
});
