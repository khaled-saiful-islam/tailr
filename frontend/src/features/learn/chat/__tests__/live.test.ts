import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { testClient } from "../../__tests__/helpers";
import { chatKeys } from "../api";
import { applyEvent, type LiveAnswer, useLiveAnswer } from "../live";
import { FakeEventSource, opened, stubEventSource } from "./eventSource";
import { message } from "./fixtures";

const empty: LiveAnswer = {
  status: "writing",
  text: "",
  steps: [],
  sources: [],
  followUps: [],
};

describe("applyEvent", () => {
  it("replaces a step with the same kind and label, and adds new ones", () => {
    const one = applyEvent(empty, "step", {
      kind: "post",
      label: "Reading the post",
      done: false,
    });
    const two = applyEvent(one, "step", {
      kind: "search",
      label: "nano",
      done: false,
    });
    const three = applyEvent(two, "step", {
      kind: "post",
      label: "Reading the post",
      done: true,
    });
    expect(three.steps).toEqual([
      { kind: "post", label: "Reading the post", done: true },
      { kind: "search", label: "nano", done: false },
    ]);
    expect(one.steps).toEqual([
      { kind: "post", label: "Reading the post", done: false },
    ]);
  });

  it("joins text as it comes", () => {
    const state = applyEvent(
      applyEvent(empty, "text", { delta: "Two " }),
      "text",
      {
        delta: "models.",
      },
    );
    expect(state.text).toBe("Two models.");
    expect(empty.text).toBe("");
  });

  it("sets sources, follow-ups and how it ended", () => {
    const sources = [
      { number: 1, name: "Example Lab", url: "https://example.org/a" },
    ];
    let state = applyEvent(empty, "sources", { sources });
    state = applyEvent(state, "follow_ups", { questions: ["What next?"] });
    expect(applyEvent(state, "done", {})).toMatchObject({
      status: "done",
      sources,
      followUps: ["What next?"],
    });
    expect(
      applyEvent(state, "failed", {
        message: "This answer didn't finish. Ask again.",
      }),
    ).toMatchObject({
      status: "failed",
      error: "This answer didn't finish. Ask again.",
    });
  });

  it("ignores events it doesn't know and data it can't read", () => {
    expect(applyEvent(empty, "ping", {})).toBe(empty);
    expect(applyEvent(empty, "text", null)).toBe(empty);
  });
});

function setup(answer = message({ id: "ans", status: "writing" })) {
  stubEventSource();
  const client = testClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  const hook = renderHook(({ current }) => useLiveAnswer(current), {
    wrapper,
    initialProps: { current: answer },
  });
  return { hook, invalidate };
}

afterEach(() => vi.unstubAllGlobals());

describe("useLiveAnswer", () => {
  it("does not open a stream for a finished answer", () => {
    const { hook } = setup(message({ text: "Saved [1].", status: "done" }));
    expect(FakeEventSource.opened).toEqual([]);
    expect(hook.result.current).toMatchObject({
      status: "done",
      text: "Saved [1].",
    });
  });

  it("follows a writing answer and closes the stream when it's done", () => {
    const { hook, invalidate } = setup();
    const source = opened();
    expect(source.url).toBe("/api/v1/learn/chat-answers/ans/live");
    expect(source.init).toEqual({ withCredentials: true });
    act(() => {
      source.emit("step", {
        kind: "post",
        label: "Reading the post",
        done: true,
      });
      source.emit("text", { delta: "Hello" });
    });
    expect(hook.result.current).toMatchObject({
      status: "writing",
      text: "Hello",
    });
    act(() => source.emit("done", {}));
    expect(hook.result.current?.status).toBe("done");
    expect(source.closed).toBe(true);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.anyChat });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.all });
  });

  it("closes the stream when the page leaves", () => {
    const { hook } = setup();
    hook.unmount();
    expect(opened().closed).toBe(true);
  });

  it("shows the saved answer once the chat is fetched again", () => {
    const { hook } = setup();
    hook.rerender({
      current: message({ id: "ans", text: "Final [1].", status: "done" }),
    });
    expect(hook.result.current).toMatchObject({
      status: "done",
      text: "Final [1].",
    });
    expect(opened().closed).toBe(true);
  });

  it("opens the stream again when it was refused and the answer is still writing", () => {
    vi.useFakeTimers();
    try {
      const { invalidate } = setup();
      const refused = opened();
      act(() => {
        refused.close(); // a deploy restarting the server: the reconnect gets a 502
        refused.onerror?.();
      });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.anyChat });
      expect(FakeEventSource.opened).toHaveLength(1);
      act(() => vi.advanceTimersByTime(30_000));
      expect(FakeEventSource.opened).toHaveLength(2);
      expect(FakeEventSource.opened[1]?.closed).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops trying once the page leaves", () => {
    vi.useFakeTimers();
    try {
      const { hook } = setup();
      const refused = opened();
      act(() => {
        refused.close();
        refused.onerror?.();
      });
      hook.unmount();
      act(() => vi.advanceTimersByTime(60_000));
      expect(FakeEventSource.opened).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
