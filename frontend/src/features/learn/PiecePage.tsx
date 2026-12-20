import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CircleAlert,
  ExternalLink,
  MessageCircle,
} from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import {
  learnKeys,
  pieceAudioUrl,
  piecePath,
  useLearnToday,
  useMarkRead,
  useMarkReadOnOpen,
  usePieceFor,
} from "./api";
import { chatPath } from "./chat/api";
import { ExplainerBody } from "./components/ExplainerBody";
import { ExplainerWriting } from "./components/ExplainerWriting";
import { LabelChip } from "./components/LabelChip";
import { PieceFoot } from "./components/PieceFoot";
import { PlayButton } from "./components/PlayButton";
import { otherSources, sourceType } from "./sections";
import type {
  ExplainerContent,
  LearnNews,
  Piece,
  Post,
  SavedPosts,
} from "./types";
import { explainerFor, explainerText, listenTime, postDay } from "./words";

type ReadyPiece = Piece & { content: ExplainerContent };

const isReady = (piece: Piece | undefined): piece is ReadyPiece =>
  piece?.status === "ready" && piece.content !== null;

/**
 * The post this explainer is about: from today's edition (fetched if this page was opened
 * directly), or from Saved or Home's list if the visit came from there.
 */
function usePostFromLearn(postId: string): Post | undefined {
  const client = useQueryClient();
  const today = useLearnToday();
  const saved = client.getQueryData<SavedPosts>(learnKeys.saved);
  const news = client.getQueryData<LearnNews>(learnKeys.news);
  return [
    ...(today.data?.posts ?? []),
    ...(saved?.posts ?? []),
    ...(news?.posts ?? []),
  ].find((post) => post.id === postId);
}

function Problem({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="panel-pink max-w-[40rem] px-5 py-5">
      <p className="flex gap-2.5">
        <CircleAlert
          className="mt-0.5 size-5 shrink-0 text-pink-deep"
          aria-hidden
        />
        {message}
      </p>
      <Button onClick={onRetry} className="mt-4">
        Try again
      </Button>
    </div>
  );
}

/** Up front, under the title: listen to it, read the original, or ask about it. */
function ListenBar({
  piece,
  original,
  postId,
}: {
  piece: Piece | undefined;
  original: string | undefined;
  postId: string;
}) {
  const ready = isReady(piece) ? piece : undefined;
  const { mutate: markRead } = useMarkRead();
  return (
    <div className="rule-dots mt-6 flex flex-wrap items-center gap-x-8 gap-y-2 pb-4">
      {ready && (
        <PlayButton
          id={`piece-${ready.id}`}
          src={pieceAudioUrl(ready.id)}
          title={ready.title}
          what="this explainer"
          size="lg"
          duration={listenTime(explainerText(ready.content))}
        />
      )}
      {original && (
        <a
          href={original}
          target="_blank"
          rel="noreferrer noopener"
          onClick={() => markRead(postId)}
          className="inline-flex min-h-11 items-center gap-2 font-semibold text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal"
        >
          <ExternalLink
            className="size-[1.125rem] text-teal-deep"
            aria-hidden
          />
          Read the original
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
      <Button asChild variant="secondary">
        <Link to={chatPath(postId)}>
          <MessageCircle className="size-[1.125rem]" aria-hidden />
          Ask about this post
        </Link>
      </Button>
    </div>
  );
}

/** Beside the reading: the post it explains, where it's from, and why it's here for you. */
function AboutPost({ post }: { post: Post }) {
  const type = sourceType(post);
  const others = otherSources(post);
  return (
    <aside aria-label="The post" className="lg:sticky lg:top-8">
      <div className="panel-pink px-5 pb-5 pt-4">
        <p className="text-[0.9375rem] font-semibold">{post.source_name}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {type && <span className="tag-outline">{type}</span>}
          <LabelChip label={post.label} />
        </div>
        <p className="mt-2 text-[0.8125rem] text-ink-2">{postDay(post)}</p>
        <p className="mt-3 font-display text-[1.3125rem] font-[750] leading-[1.08] [font-stretch:75%]">
          {post.title}
        </p>
        {post.why && (
          <p className="mt-3 text-[0.9375rem] text-ink-2">
            <span className="why-tag">Why you</span>
            {post.why}
          </p>
        )}
        {others.length > 0 && (
          <p className="mt-2 text-[0.875rem] text-ink-2">
            Also covered by{" "}
            {others.map((source, index) => (
              <span key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-semibold text-ink underline hover:decoration-teal"
                >
                  {source.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                {index < others.length - 1 ? ", " : ""}
              </span>
            ))}
          </p>
        )}
      </div>
    </aside>
  );
}

function Body({
  view,
  post,
}: {
  view: ReturnType<typeof usePieceFor>;
  post: Post | undefined;
}) {
  const { piece, start, query, retry } = view;
  const [reported, setReported] = useState(false);
  if (reported)
    return (
      <div className="max-w-[40rem]">
        <p className="type-heading">Thanks for telling us.</p>
        <p className="mt-2 text-ink-2">
          This explainer is hidden for you now, and someone at Tailr will check
          it.
        </p>
        <Button asChild className="mt-5">
          <Link to="/daily-read">Back to Daily Read</Link>
        </Button>
      </div>
    );
  if (start.isError)
    return <Problem message={start.error.message} onRetry={retry} />;
  if (!piece)
    return (
      <p role="status" className="flex items-center gap-3 text-ink-2">
        <Spinner className="size-5" /> Opening your explainer.
      </p>
    );
  if (piece.status === "failed")
    return (
      <Problem
        message={piece.error ?? "Tailr couldn't write this explainer."}
        onRetry={retry}
      />
    );
  if (isReady(piece))
    return (
      <>
        <ExplainerBody explainer={piece.content} />
        <PieceFoot piece={piece} onReported={() => setReported(true)} />
      </>
    );
  if (query.isError)
    return (
      <Problem
        message={query.error.message}
        onRetry={() => void query.refetch()}
      />
    );
  return <ExplainerWriting post={post} />;
}

function PieceView({ postId }: { postId: string }) {
  const view = usePieceFor(postId);
  const post = usePostFromLearn(postId);
  useMarkReadOnOpen(postId);
  const { piece } = view;
  const title = piece?.title ?? post?.title;
  const original = post?.url ?? piece?.sources[0]?.url;
  return (
    <div className="page-wrap pb-20 pt-4 md:pt-6">
      <Link
        to="/daily-read"
        className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink-2 underline decoration-transparent decoration-2 underline-offset-[0.3em] hover:text-ink hover:decoration-pink"
      >
        <ArrowLeft className="size-4" aria-hidden /> Daily Read
      </Link>

      <header className="mt-3 max-w-[60rem]">
        <h1 className="type-title">{title ?? " "}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          {post && <LabelChip label={post.label} />}
          {piece && (
            <p className="text-[1.0625rem] text-ink-2">{explainerFor(piece)}</p>
          )}
        </div>
      </header>
      <ListenBar piece={piece} original={original} postId={postId} />

      <div className="mt-10 grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,48rem)_minmax(15rem,21rem)] lg:justify-between">
        <div className="min-w-0">
          <Body key={postId} view={view} post={post} />
        </div>
        {post && <AboutPost post={post} />}
      </div>
    </div>
  );
}

/**
 * `/daily-read/:postId/explainer`: a post's 5-minute explainer on its own reading page.
 * Opening it marks the post read. Old lab links (`/daily-read/:postId/lab`) land here too.
 */
export function PiecePage() {
  const { postId, kind } = useParams();
  if (!postId) return <Navigate to="/daily-read" replace />;
  if (kind === "lab") return <Navigate to={piecePath(postId)} replace />;
  if (kind !== "explainer") return <Navigate to="/daily-read" replace />;
  return <PieceView key={postId} postId={postId} />;
}
