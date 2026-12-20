import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { fakeServer, testClient } from "../../__tests__/helpers";
import { chatKeys, chatPath, useAsk, useStartOver } from "../api";
import type { AnswerStarted, Chat } from "../types";
import { chat, message } from "./fixtures";

afterEach(() => vi.unstubAllGlobals());

function wrap() {
  const client = testClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

it("opens a post's chat at its own address", () => {
  expect(chatPath("a")).toBe("/daily-read/a/chat");
});

it("asking puts the question and the writing answer in the chat", async () => {
  const started: AnswerStarted = {
    chat_id: "c1",
    question: message({ id: "q", role: "question", text: "What is new?" }),
    answer: message({ id: "ans", status: "writing" }),
  };
  const server = fakeServer({
    "POST /posts/a/chat/questions": { status: 202, body: started },
  });
  const { client, wrapper } = wrap();
  client.setQueryData<Chat>(chatKeys.chat("a"), chat());
  const { result } = renderHook(() => useAsk("a"), { wrapper });
  await act(() => result.current.mutateAsync("What is new?"));
  expect(server.calls[0]?.body).toEqual({ text: "What is new?" });
  const cached = client.getQueryData<Chat>(chatKeys.chat("a"));
  expect(cached?.id).toBe("c1");
  expect(cached?.messages.map((m) => m.id)).toEqual(["q", "ans"]);
  expect(cached?.questions_left).toBe(19);
});

it("starting over empties the chat", async () => {
  const server = fakeServer({ "DELETE /chats/c1/messages": { status: 204 } });
  const { client, wrapper } = wrap();
  client.setQueryData<Chat>(
    chatKeys.chat("a"),
    chat({ id: "c1", messages: [message({ id: "q", role: "question" })] }),
  );
  const { result } = renderHook(() => useStartOver("a"), { wrapper });
  await act(() => result.current.mutateAsync("c1"));
  expect(server.count("DELETE /chats/c1/messages")).toBe(1);
  await waitFor(() =>
    expect(client.getQueryData<Chat>(chatKeys.chat("a"))?.messages).toEqual([]),
  );
});
