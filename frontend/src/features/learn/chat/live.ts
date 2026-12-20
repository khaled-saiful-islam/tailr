/**
 * Following an answer as it's written, over server-sent events. The stream replays from
 * the start, so leaving the page and coming back shows the whole answer; the browser's own
 * reconnect sends the last event id and carries on from there.
 */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { chatKeys } from "./api";
import type { ChatMessage, ChatSource, ChatStep } from "./types";

export interface LiveAnswer {
  status: "writing" | "done" | "failed";
  text: string;
  steps: ChatStep[];
  sources: ChatSource[];
  followUps: string[];
  error?: string;
}

const EVENTS = [
  "step",
  "text",
  "sources",
  "follow_ups",
  "done",
  "failed",
] as const;

const record = (data: unknown): Record<string, unknown> | null =>
  data && typeof data === "object" ? (data as Record<string, unknown>) : null;

function withStep(steps: ChatStep[], step: ChatStep): ChatStep[] {
  const same = (s: ChatStep) => s.kind === step.kind && s.label === step.label;
  return steps.some(same)
    ? steps.map((s) => (same(s) ? step : s))
    : [...steps, step];
}

/** The answer after one event; a new object, or the same one if the event changes nothing. */
export function applyEvent(
  state: LiveAnswer,
  event: string,
  data: unknown,
): LiveAnswer {
  const fields = record(data);
  if (event === "done") return { ...state, status: "done" };
  if (!fields) return state;
  switch (event) {
    case "step":
      return typeof fields.kind === "string" && typeof fields.label === "string"
        ? {
            ...state,
            steps: withStep(state.steps, {
              kind: fields.kind,
              label: fields.label,
              done: fields.done === true,
            }),
          }
        : state;
    case "text":
      return typeof fields.delta === "string"
        ? { ...state, text: state.text + fields.delta }
        : state;
    case "sources":
      return Array.isArray(fields.sources)
        ? { ...state, sources: fields.sources as ChatSource[] }
        : state;
    case "follow_ups":
      return Array.isArray(fields.questions)
        ? { ...state, followUps: fields.questions as string[] }
        : state;
    case "failed":
      return {
        ...state,
        status: "failed",
        error: typeof fields.message === "string" ? fields.message : undefined,
      };
    default:
      return state;
  }
}

export function fromMessage(message: ChatMessage): LiveAnswer {
  return {
    status: message.status,
    text: message.text,
    steps: message.steps,
    sources: message.sources,
    followUps: message.follow_ups,
  };
}

/**
 * The answer as it's being written; for a finished one, what was saved. A stream is
 * opened only for a `writing` answer, and closed when it ends or the page leaves.
 */
const RETRY_FIRST_MS = 2_000;
const RETRY_MAX_MS = 30_000;

function retryDelay(attempt: number): number {
  return Math.min(RETRY_MAX_MS, RETRY_FIRST_MS * 2 ** attempt);
}

export function useLiveAnswer(
  answer: ChatMessage | undefined,
): LiveAnswer | undefined {
  const client = useQueryClient();
  const [live, setLive] = useState<{ id: string; state: LiveAnswer } | null>(
    null,
  );
  const writingId = answer?.status === "writing" ? answer.id : null;
  // Bumped to open the stream again after the server refused it (a deploy, a blip).
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!writingId) return;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const source = new EventSource(
      `/api/v1/learn/chat-answers/${writingId}/live`,
      {
        withCredentials: true,
      },
    );
    const refetch = () => {
      void client.invalidateQueries({ queryKey: chatKeys.anyChat });
      void client.invalidateQueries({ queryKey: chatKeys.all });
    };
    const empty = fromMessage({
      ...(answer as ChatMessage),
      text: "",
      steps: [],
    });
    setLive({ id: writingId, state: empty });
    for (const type of EVENTS) {
      source.addEventListener(type, (message) => {
        let data: unknown = null;
        try {
          data = JSON.parse((message as MessageEvent<string>).data);
        } catch {
          return;
        }
        setLive((current) =>
          current?.id === writingId
            ? { id: writingId, state: applyEvent(current.state, type, data) }
            : current,
        );
        if (type === "done" || type === "failed") {
          source.close();
          refetch();
        }
      });
    }
    source.onerror = () => {
      // A refused stream doesn't reconnect by itself. Read the saved chat, and if the
      // answer is still writing then, open it again a little later (2s, 4s, … 30s).
      if (source.readyState !== EventSource.CLOSED) return;
      refetch();
      retry = setTimeout(() => setAttempt((n) => n + 1), retryDelay(attempt));
    };
    return () => {
      clearTimeout(retry);
      source.close();
    };
    // The stream belongs to the answer's id; its other fields change as it's written.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writingId, attempt, client]);

  if (!answer) return undefined;
  if (answer.status !== "writing") return fromMessage(answer);
  return live?.id === answer.id ? live.state : fromMessage(answer);
}
