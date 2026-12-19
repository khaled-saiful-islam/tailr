import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";

export interface Call {
  method: string;
  path: string;
  body: unknown;
}

type Answer =
  | { status?: number; body?: unknown }
  | (() => { status?: number; body?: unknown });

/**
 * A fake backend: answers keyed by "METHOD /path" (path after /api/v1/learn). Unknown
 * routes answer 404. Every call is recorded.
 */
export function fakeServer(routes: Record<string, Answer>) {
  const calls: Call[] = [];
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      // The generated client sends a Request; Learn's own fetch sends a path.
      const request = input instanceof Request ? input : null;
      const url = request ? request.url : String(input);
      const method = init?.method ?? request?.method ?? "GET";
      const path = new URL(url, "http://localhost").pathname.replace(
        "/api/v1/learn",
        "",
      );
      const raw = init?.body ?? (request ? await request.text() : undefined);
      const body = raw ? JSON.parse(String(raw)) : undefined;
      calls.push({ method, path, body });
      const route = routes[`${method} ${path}`];
      const answer = typeof route === "function" ? route() : route;
      if (!answer)
        return new Response(
          JSON.stringify({
            error: { code: "not_found", message: "Not found." },
          }),
          { status: 404 },
        );
      const status = answer.status ?? 200;
      return new Response(
        status === 204 ? null : JSON.stringify(answer.body ?? {}),
        { status },
      );
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  return {
    calls,
    fetchMock,
    set(key: string, answer: Answer) {
      routes[key] = answer;
    },
    count: (key: string) =>
      calls.filter((c) => `${c.method} ${c.path}` === key).length,
  };
}

/** A query client for tests: nothing is retried. */
export function testClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

export function renderWithClient(node: ReactNode, client = testClient()) {
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter>{node}</MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

/** Render `element` at `path`, matched by `pattern` (for pages that read the URL). */
export function renderAt(
  path: string,
  pattern: string,
  element: ReactNode,
  client = testClient(),
) {
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={pattern} element={element} />
            <Route path="*" element={<p>Somewhere else</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

/** A browser that plays audio: records what it was asked to play, and starts at once. */
export function fakeAudio({ fails = false }: { fails?: boolean } = {}) {
  const played: string[] = [];
  const paused = vi.fn();
  class FakeAudio {
    src = "";
    onplaying: (() => void) | null = null;
    onwaiting: (() => void) | null = null;
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    pause = paused;
    play() {
      played.push(this.src);
      if (fails) return Promise.reject(new Error("no audio"));
      queueMicrotask(() => this.onplaying?.());
      return Promise.resolve();
    }
  }
  vi.stubGlobal("Audio", FakeAudio);
  return { played, paused };
}
