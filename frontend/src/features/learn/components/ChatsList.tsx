import { ArrowRight, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { IconButton } from "@/components/ui/controls";
import { chatPath, useStartOver } from "../chat/api";
import { DeleteChatDialog } from "../chat/components/DeleteChatDialog";
import type { ChatRow } from "../chat/types";
import { chatWhen } from "../chat/words";

/** One chat: the row opens it; the bin beside it deletes it, once confirmed. */
function ChatItem({ chat }: { chat: ChatRow }) {
  const remove = useStartOver(chat.post.id);
  const [confirming, setConfirming] = useState(false);
  const count =
    chat.questions === 1 ? "1 question" : `${chat.questions} questions`;
  return (
    <li className="rule-dots relative">
      <Link
        to={chatPath(chat.post.id)}
        className="group block py-5 pr-12 no-underline"
      >
        <p className="break-words font-display text-[1.375rem] font-[750] leading-[1.08] [font-stretch:75%] group-hover:underline group-hover:decoration-pink group-hover:decoration-2 group-hover:underline-offset-[0.2em]">
          {chat.post.title}
        </p>
        <p className="mt-1.5 text-[0.875rem] text-ink-2">
          {chat.post.source_name}. {count}, last {chatWhen(chat.last_at)}
        </p>
        <p className="mt-3 text-[0.8125rem] font-semibold text-ink-3">
          You asked
        </p>
        <p className="mt-0.5 break-words text-ink">{chat.last_question}</p>
        <p className="mt-2.5 inline-flex min-h-9 items-center gap-1.5 font-semibold text-ink">
          Continue
          <ArrowRight
            className="size-4 text-teal-deep transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden
          />
        </p>
      </Link>
      <IconButton
        label={`Delete the chat about ${chat.post.title}`}
        tone="danger"
        onClick={() => setConfirming(true)}
        className="absolute right-0 top-4 size-11"
      >
        <Trash2 className="size-4" aria-hidden />
      </IconButton>
      <DeleteChatDialog
        title="Delete this chat?"
        description="Your questions and answers about this post will be deleted."
        confirm="Delete"
        open={confirming}
        onOpenChange={(open) => {
          setConfirming(open);
          if (!open) remove.reset();
        }}
        onConfirm={() =>
          remove.mutate(chat.id, { onSuccess: () => setConfirming(false) })
        }
        pending={remove.isPending}
        error={remove.error?.message ?? null}
      />
    </li>
  );
}

/** The person's chats, newest first. */
export function ChatsList({ chats }: { chats: ChatRow[] }) {
  return (
    <div className="pt-2">
      <h2 className="sr-only">Your chats</h2>
      <ol>
        {chats.map((chat) => (
          <ChatItem key={chat.id} chat={chat} />
        ))}
      </ol>
    </div>
  );
}
