import { Ban, Bookmark, MessageCircle, Timer } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { piecePath, postAudioUrl, useNotForMe, useSetSaved } from "../api";
import { chatPath } from "../chat/api";
import type { Post } from "../types";
import { EXPLAINER_NAME, listenTime } from "../words";
import { PlayButton } from "./PlayButton";

/** A row action: a teal sign and a word, underlined in pink on hover. */
const action =
  "press inline-flex min-h-11 items-center gap-[0.4375rem] rounded-[2px] px-0.5 text-[0.90625rem] font-semibold text-ink decoration-pink decoration-2 underline-offset-[0.3em] hover:underline [&>svg]:size-[1.1875rem] [&>svg]:shrink-0 [&>svg]:text-teal-deep";

function SaveButton({ post, inSaved }: { post: Post; inSaved: boolean }) {
  const setSaved = useSetSaved();
  const toggle = () => {
    const saved = !post.saved;
    setSaved.mutate({ post, saved });
    if (!saved && inSaved)
      toast("Removed from Saved", {
        description: post.title,
        action: {
          label: "Undo",
          onClick: () => setSaved.mutate({ post, saved: true }),
        },
      });
  };
  return (
    <button
      type="button"
      aria-pressed={post.saved}
      onClick={toggle}
      className={action}
    >
      <Bookmark
        aria-hidden
        className={cn(post.saved && "fill-pink !text-ink")}
        strokeWidth={post.saved ? 1.75 : 2}
      />
      {post.saved ? "Saved" : "Save"}
    </button>
  );
}

/**
 * What to do with a post: hear its summary, open its 5-minute explainer (the way in,
 * printed on a teal plate), ask about it, save it, or say it's not for you.
 */
export function PostActions({
  post,
  inSaved,
  onRead,
}: {
  post: Post;
  /** On the Saved tab: no "Not for me", and un-saving offers an undo. */
  inSaved: boolean;
  /** Marks the post read (listening counts). */
  onRead: () => void;
}) {
  const notForMe = useNotForMe();
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-[1.125rem] gap-y-0.5">
      {post.summary && (
        <PlayButton
          id={`summary-${post.id}`}
          src={postAudioUrl(post.id)}
          title={post.title}
          what="the summary"
          duration={listenTime(post.summary)}
          onPlay={onRead}
        />
      )}
      <Link
        to={piecePath(post.id)}
        className={cn(
          action,
          "relative isolate -ml-2 px-2.5 before:absolute before:inset-x-0 before:inset-y-1.5 before:-z-10 before:rounded-[2px] before:bg-teal-tint",
        )}
      >
        <Timer aria-hidden />
        {EXPLAINER_NAME}
        <span className="sr-only">: {post.title}</span>
      </Link>
      <Link to={chatPath(post.id)} className={action}>
        <MessageCircle aria-hidden />
        {post.has_chat ? "Your chat" : "Ask"}
        <span className="sr-only">: {post.title}</span>
      </Link>
      <SaveButton post={post} inSaved={inSaved} />
      {!inSaved && (
        <button
          type="button"
          onClick={() => notForMe.mutate({ postId: post.id })}
          className={cn(action, "text-ink-3 [&>svg]:text-ink-3")}
        >
          <Ban aria-hidden />
          Not for me
          <span className="sr-only">: {post.title}</span>
        </button>
      )}
    </div>
  );
}
