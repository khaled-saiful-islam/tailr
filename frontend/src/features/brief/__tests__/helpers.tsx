import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import type { Match, MatchDetail } from "../api";

export interface Call {
  method: string;
  path: string;
  query: string;
  body: unknown;
}

type Answer = { status?: number; body?: unknown };

/**
 * A fake backend keyed by "METHOD /path" (the path after /api/v1). Unknown routes
 * answer 404; every call is recorded with its query string.
 */
export function fakeApi(routes: Record<string, Answer>) {
  const calls: Call[] = [];
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = input instanceof Request ? input : null;
      const url = new URL(
        request ? request.url : String(input),
        "http://localhost",
      );
      const method = init?.method ?? request?.method ?? "GET";
      const path = url.pathname.replace("/api/v1", "");
      const raw = init?.body ?? (request ? await request.text() : undefined);
      const body = raw ? JSON.parse(String(raw)) : undefined;
      calls.push({ method, path, query: url.search, body });
      const answer = routes[`${method} ${path}`];
      if (!answer)
        return new Response(
          JSON.stringify({
            error: { code: "not_found", message: "Not found." },
          }),
          { status: 404 },
        );
      return new Response(JSON.stringify(answer.body ?? {}), {
        status: answer.status ?? 200,
      });
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  return { calls };
}

export function renderPage(node: ReactNode, path = "/") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
    </QueryClientProvider>,
  );
}

export function match(id: string, overrides: Partial<Match> = {}): Match {
  return {
    id,
    score: 88,
    parts: { skills: 90, role: 100, experience: 85, location: 100, pay: 80 },
    status: "seen",
    origin: "brief",
    created_at: new Date().toISOString(),
    review: {
      headline: "Your RAG work fits their assistant.",
      why: ["You built a RAG assistant."],
      matched: ["Python"],
      missing: [],
      gaps: [],
    },
    job: {
      id: `job-${id}`,
      source: "linkedin",
      url: `https://example.org/${id}`,
      title: `Job ${id}`,
      company: "Teratai Bank",
      location: "Kuala Lumpur",
      work_mode: "hybrid",
      employment_type: "full_time",
      posted_at: null,
      posted_text: null,
      salary_text: null,
      salary_min: 12000,
      salary_max: 16000,
      company_logo: null,
      applicants: null,
      short_ad: false,
    },
    ...overrides,
  };
}

export function detail(overrides: Partial<MatchDetail> = {}): MatchDetail {
  return {
    ...match("m1"),
    description: "The full ad.",
    insights: null,
    requirements: [],
    application: null,
    ...overrides,
  };
}
