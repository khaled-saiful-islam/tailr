/** A post's chat: the history list, one chat, asking, and starting over. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { learnFetch, learnKeys } from "../api";
import type { AnswerStarted, Chat, Chats } from "./types";

export const chatKeys = {
  /** The history list. */
  all: ["learn", "chats"] as const,
  /** Every post's chat (a prefix of `chat`). */
  anyChat: ["learn", "chat"] as const,
  chat: (postId: string) => ["learn", "chat", postId] as const,
};

export const chatPath = (postId: string) => `/daily-read/${postId}/chat`;

export function useChats() {
  return useQuery({
    queryKey: chatKeys.all,
    queryFn: () => learnFetch<Chats>("/chats"),
  });
}

export function useChat(postId: string) {
  return useQuery({
    queryKey: chatKeys.chat(postId),
    queryFn: () => learnFetch<Chat>(`/posts/${postId}/chat`),
  });
}

/** Ask a question. The first one also saves the post, so the post lists are refetched. */
export function useAsk(postId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (text: string) =>
      learnFetch<AnswerStarted>(`/posts/${postId}/chat/questions`, {
        method: "POST",
        body: { text },
      }),
    onSuccess: (started) => {
      client.setQueryData<Chat>(chatKeys.chat(postId), (chat) =>
        chat
          ? {
              ...chat,
              id: started.chat_id,
              messages: [...chat.messages, started.question, started.answer],
              questions_left: Math.max(0, chat.questions_left - 1),
            }
          : chat,
      );
      for (const queryKey of [
        chatKeys.all,
        learnKeys.today,
        learnKeys.saved,
        learnKeys.earlier,
      ])
        void client.invalidateQueries({ queryKey });
    },
  });
}

/**
 * Clear the chat's questions and answers (today's count stays). An empty chat leaves the
 * history list, so this is also how a chat is deleted from there.
 */
export function useStartOver(postId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (chatId: string) =>
      learnFetch<void>(`/chats/${chatId}/messages`, { method: "DELETE" }),
    onSuccess: (_, chatId) => {
      client.setQueryData<Chats>(chatKeys.all, (list) =>
        list
          ? { ...list, chats: list.chats.filter((row) => row.id !== chatId) }
          : list,
      );
      client.setQueryData<Chat>(chatKeys.chat(postId), (chat) =>
        chat ? { ...chat, messages: [] } : chat,
      );
      void client.invalidateQueries({ queryKey: chatKeys.chat(postId) });
      void client.invalidateQueries({ queryKey: chatKeys.all });
    },
  });
}
