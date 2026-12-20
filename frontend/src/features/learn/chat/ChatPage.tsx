import { ArrowLeft, CircleAlert } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useAsk, useChat, useStartOver } from "./api";
import { Composer } from "./components/Composer";
import { DeleteChatDialog } from "./components/DeleteChatDialog";
import { Exchange } from "./components/Exchange";
import { PostStrip } from "./components/PostStrip";
import { Starters } from "./components/Starters";
import { useFollowBottom } from "./follow";
import type { ChatMessage } from "./types";

interface Pair {
  question: ChatMessage;
  answer?: ChatMessage;
}

/** Each question with the answer that follows it. */
function pairs(messages: ChatMessage[]): Pair[] {
  return messages.reduce<Pair[]>((list, message) => {
    if (message.role === "question") return [...list, { question: message }];
    const last = list[list.length - 1];
    if (!last || last.answer) return list;
    return [...list.slice(0, -1), { ...last, answer: message }];
  }, []);
}

function ChatView({ postId }: { postId: string }) {
  const query = useChat(postId);
  const ask = useAsk(postId);
  const startOver = useStartOver(postId);
  const [confirming, setConfirming] = useState(false);
  const exchanges = pairs(query.data?.messages ?? []);
  const follow = useFollowBottom(exchanges.length);

  if (query.isPending)
    return (
      <p role="status" className="mt-6 flex items-center gap-3 text-ink-2">
        <Spinner className="size-5" /> Opening the chat.
      </p>
    );
  if (query.isError)
    return (
      <div role="alert" className="panel-pink mt-6 max-w-[40rem] px-5 py-5">
        <p className="flex gap-2.5">
          <CircleAlert
            className="mt-0.5 size-5 shrink-0 text-pink-deep"
            aria-hidden
          />
          {query.error.message}
        </p>
        <Button onClick={() => void query.refetch()} className="mt-4">
          Try again
        </Button>
      </div>
    );

  const chat = query.data;
  const writing = chat.messages.some((message) => message.status === "writing");
  const busy = writing || ask.isPending;
  const onAsk = async (text: string) => {
    try {
      await ask.mutateAsync(text);
      return true;
    } catch {
      void query.refetch(); // the count or a writing answer may have changed
      return false;
    }
  };
  const confirm = () =>
    chat.id &&
    startOver.mutate(chat.id, { onSuccess: () => setConfirming(false) });

  return (
    <>
      <PostStrip post={chat.post} />
      {exchanges.length === 0 ? (
        <Starters
          starters={chat.starters}
          disabled={busy || chat.questions_left <= 0}
          onAsk={(text) => void onAsk(text)}
        />
      ) : (
        <ol ref={follow} aria-label="Your chat" className="mt-2">
          {exchanges.map((pair, index) => {
            const last = index === exchanges.length - 1;
            return (
              <Exchange
                key={pair.question.id}
                question={pair.question}
                answer={pair.answer}
                latest={last}
                disabled={busy || chat.questions_left <= 0}
                onAsk={(text) => void onAsk(text)}
              />
            );
          })}
        </ol>
      )}
      <Composer
        disabled={busy}
        left={chat.questions_left}
        resetAt={chat.questions_reset_at}
        error={ask.error?.message ?? null}
        onAsk={onAsk}
        onStartOver={
          chat.id && exchanges.length > 0
            ? () => setConfirming(true)
            : undefined
        }
      />
      <DeleteChatDialog
        title="Start this chat over?"
        description="Your questions and answers here will be deleted."
        confirm="Start over"
        open={confirming}
        onOpenChange={(open) => {
          setConfirming(open);
          if (!open) startOver.reset();
        }}
        onConfirm={confirm}
        pending={startOver.isPending}
        error={startOver.error?.message ?? null}
      />
    </>
  );
}

/**
 * `/daily-read/:postId/chat`: ask about one post. The model answers from the post, and
 * from the web when the post doesn't say, citing its sources. One chat per post, kept.
 */
export function ChatPage() {
  const { postId } = useParams();
  if (!postId) return <Navigate to="/daily-read" replace />;
  return (
    <div className="page-wrap pb-2 pt-4 md:pt-6">
      <Link
        to="/daily-read"
        className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink-2 underline decoration-transparent decoration-2 underline-offset-[0.3em] hover:text-ink hover:decoration-pink"
      >
        <ArrowLeft className="size-4" aria-hidden /> Daily Read
      </Link>
      <div className="max-w-[44rem]">
        <ChatView key={postId} postId={postId} />
      </div>
    </div>
  );
}
