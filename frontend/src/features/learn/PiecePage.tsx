import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookOpenText,
  Check,
  CircleAlert,
  ExternalLink,
  FlaskConical,
} from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { isActive, useTaskList } from "@/features/tasks/api";
import { cn } from "@/lib/cn";
import { learnKeys, pieceAudioUrl, piecePath, usePieceFor } from "./api";
import { STEPS, stepOf } from "./steps";
import { ExplainerBody } from "./components/ExplainerBody";
import { LabBody } from "./components/LabBody";
import { LabelMark } from "./components/LabelMark";
import { PieceFoot } from "./components/PieceFoot";
import { PlayButton } from "./components/PlayButton";
import type {
  Edition,
  ExplainerContent,
  LabContent,
  Piece,
  PieceKind,
  Post,
  SavedPosts,
} from "./types";
import { DEPTH_WORDS, KIND_WORDS, LANGUAGE_WORDS, listenTime } from "./words";

type ReadyPiece = Piece & { content: ExplainerContent | LabContent };

const KINDS: PieceKind[] = ["explainer", "lab"];
const OTHER: Record<PieceKind, PieceKind> = {
  explainer: "lab",
  lab: "explainer",
};
const KIND_ICON = { explainer: BookOpenText, lab: FlaskConical } as const;

const isLab = (content: Piece["content"]): content is LabContent =>
  Boolean(content && "steps" in content);

const isReady = (piece: Piece | undefined): piece is ReadyPiece =>
  piece?.status === "ready" && piece.content !== null;

/** "Written for Nursing · Using AI at work · Bahasa Malaysia" */
function metaLine(piece: Piece): string {
  return [
    `Written for ${piece.group_label}`,
    DEPTH_WORDS[piece.depth],
    piece.language === "ms" ? LANGUAGE_WORDS.ms : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The post, if this visit came from Learn (today's edition or Saved). */
function usePostFromLearn(postId: string): Post | undefined {
  const client = useQueryClient();
  const today = client.getQueryData<Edition>(learnKeys.today);
  const saved = client.getQueryData<SavedPosts>(learnKeys.saved);
  return [...(today?.posts ?? []), ...(saved?.posts ?? [])].find(
    (post) => post.id === postId,
  );
}

function Writing({ kind }: { kind: PieceKind }) {
  const { pathname } = useLocation();
  const tasks = useTaskList();
  const task = tasks.data?.items.find(
    (item) => item.link === pathname && isActive(item),
  );
  const at = stepOf(task?.stage);
  return (
    <div role="status" className="max-w-[36rem]">
      <p className="text-[1.125rem] font-semibold">
        Tailr is writing your {kind}. About {kind === "lab" ? 20 : 15} seconds.
      </p>
      <p className="mt-1 text-ink-2">
        You can leave this page: it keeps going under Working on it, and opens
        straight away next time.
      </p>
      <ol className="mt-6 border-t border-line">
        {STEPS[kind].map((step, index) => (
          <li
            key={step}
            aria-current={index === at ? "step" : undefined}
            className={cn(
              "flex items-center gap-3 border-b border-line py-3",
              index > at && "text-ink-3",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full",
                index < at && "bg-hue-learn text-hue-learn-ink",
                index === at && "text-hue-learn-text",
                index > at && "border-[1.5px] border-line-strong",
              )}
            >
              {index < at ? (
                <Check className="size-3.5" strokeWidth={3} />
              ) : index === at ? (
                <Spinner className="size-4" />
              ) : null}
            </span>
            <span className={cn(index === at && "font-semibold")}>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Problem({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="max-w-[36rem] border-t-2 border-pin pt-4">
      <p className="flex gap-2.5">
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-pin" aria-hidden />
        {message}
      </p>
      <Button onClick={onRetry} className="mt-4">
        Try again
      </Button>
    </div>
  );
}

/** Listen, the original, and the other way in: beside the reading on wide screens. */
function Side({
  piece,
  post,
  postId,
  kind,
}: {
  piece: Piece | undefined;
  post: Post | undefined;
  postId: string;
  kind: PieceKind;
}) {
  const ready = isReady(piece) ? piece : undefined;
  const original = post?.url ?? piece?.sources[0]?.url;
  const other = OTHER[kind];
  const OtherIcon = KIND_ICON[other];
  return (
    <div className="flex flex-col items-start gap-4 lg:sticky lg:top-10">
      {ready && !isLab(ready.content) && (
        <PlayButton
          id={`piece-${ready.id}`}
          src={pieceAudioUrl(ready.id)}
          title={ready.title}
          what="this explainer"
          size="lg"
          duration={listenTime(
            [
              ready.content.what_it_is,
              ready.content.why_it_matters,
              ready.content.example.text,
              ...ready.content.key_points,
            ].join(" "),
          )}
          className="-ml-0.5"
        />
      )}
      <div className="flex w-full flex-col border-t border-line">
        {original && (
          <a
            href={original}
            target="_blank"
            rel="noreferrer noopener"
            className="flex items-center gap-2.5 border-b border-line py-3 font-semibold hover:text-ink-2"
          >
            <ExternalLink className="size-4 text-ink-3" aria-hidden />
            Read the original
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
        <Link
          to={piecePath(postId, other)}
          className="flex items-center gap-2.5 border-b border-line py-3 font-semibold hover:text-ink-2"
        >
          <OtherIcon className="size-4 text-ink-3" aria-hidden />
          {other === "lab" ? "Try the 30-min lab" : "Read the 5-min explainer"}
        </Link>
      </div>
    </div>
  );
}

function Body({
  kind,
  view,
}: {
  kind: PieceKind;
  view: ReturnType<typeof usePieceFor>;
}) {
  const { piece, start, query, retry } = view;
  const [reported, setReported] = useState(false);
  if (reported)
    return (
      <div className="max-w-[36rem]">
        <p className="text-[1.125rem] font-semibold">Thanks for telling us.</p>
        <p className="mt-2 text-ink-2">
          This {kind} is hidden for you now, and someone at Tailr will check it.
        </p>
        <Button asChild className="mt-5">
          <Link to="/learn">Back to Learn</Link>
        </Button>
      </div>
    );
  if (start.isError)
    return <Problem message={start.error.message} onRetry={retry} />;
  if (!piece)
    return (
      <p role="status" className="flex items-center gap-3 text-ink-2">
        <Spinner className="size-5" /> Opening your {kind}.
      </p>
    );
  if (piece.status === "failed")
    return (
      <Problem
        message={piece.error ?? `Tailr couldn't write this ${kind}.`}
        onRetry={retry}
      />
    );
  if (isReady(piece))
    return (
      <div className="max-w-[44rem]">
        {isLab(piece.content) ? (
          <LabBody lab={piece.content} />
        ) : (
          <ExplainerBody explainer={piece.content} />
        )}
        <PieceFoot piece={piece} onReported={() => setReported(true)} />
      </div>
    );
  if (query.isError)
    return (
      <Problem
        message={query.error.message}
        onRetry={() => void query.refetch()}
      />
    );
  return <Writing kind={kind} />;
}

function PieceView({ postId, kind }: { postId: string; kind: PieceKind }) {
  const view = usePieceFor(postId, kind);
  const post = usePostFromLearn(postId);
  const { piece } = view;
  const title = piece?.title ?? post?.title;
  const KindIcon = KIND_ICON[kind];
  return (
    <div className="mx-auto w-full max-w-[80rem] px-5 pb-16 pt-8 sm:px-8 lg:px-10 xl:px-16 lg:pt-12">
      <Link
        to="/learn"
        className="inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold text-ink-2 hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden /> Learn
      </Link>

      <header className="mt-6 max-w-[56rem]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="index-tab type-tab [--tab-ink:var(--hue-learn-ink)] [--tab:var(--hue-learn)]">
            <KindIcon className="size-3.5" strokeWidth={2.25} aria-hidden />
            {KIND_WORDS[kind]}
          </span>
          {post && (
            <LabelMark label={post.label} own className="rounded-[5px]" />
          )}
        </div>
        <h1 className="type-title mt-4 text-balance">{title ?? " "}</h1>
        {piece && (
          <p className="mt-3 text-[1.0625rem] text-ink-2">{metaLine(piece)}</p>
        )}
      </header>

      <div className="mt-10 grid gap-x-12 gap-y-8 lg:grid-cols-12">
        <aside className="lg:order-last lg:col-span-4">
          <Side piece={piece} post={post} postId={postId} kind={kind} />
        </aside>
        <div className="min-w-0 lg:col-span-8">
          <Body key={`${postId}-${kind}`} kind={kind} view={view} />
        </div>
      </div>
    </div>
  );
}

/** `/learn/:postId/:kind`: a 5-minute explainer or a 30-minute lab on its own page. */
export function PiecePage() {
  const { postId, kind } = useParams();
  if (!postId || !KINDS.includes(kind as PieceKind))
    return <Navigate to="/learn" replace />;
  return (
    <PieceView
      key={`${postId}-${kind}`}
      postId={postId}
      kind={kind as PieceKind}
    />
  );
}
