/**
 * Compile-time proof that Learn's hand-written types match the backend. If the backend's
 * shapes change, `make gen-api` regenerates the schema and this file stops compiling.
 */
import type { components } from "@/lib/api/schema";
import type {
  Edition,
  LearnNews,
  LearnSettings,
  LearnSettingsUpdate,
  Piece,
  ProfessionGroup,
  SavedPosts,
} from "./types";
import type { AnswerStarted, Chat, Chats } from "./chat/types";

type Schemas = components["schemas"];
type Fits<A, B> = [A] extends [B] ? true : false;
type Expect<T extends true> = T;

export type LearnContractChecks = [
  Expect<Fits<Schemas["EditionOut"], Edition>>,
  Expect<Fits<Schemas["SavedOut"], SavedPosts>>,
  Expect<Fits<Schemas["LearnNewsOut"], LearnNews>>,
  Expect<Fits<Schemas["PieceOut"], Piece>>,
  Expect<Fits<Schemas["LearnSettingsOut"], LearnSettings>>,
  Expect<Fits<Schemas["ProfessionGroupOut"], ProfessionGroup>>,
  Expect<Fits<LearnSettingsUpdate, Schemas["LearnSettingsUpdate"]>>,
  Expect<Fits<Schemas["ChatOut"], Chat>>,
  Expect<Fits<Schemas["ChatsOut"], Chats>>,
  Expect<Fits<Schemas["AnswerStartedOut"], AnswerStarted>>,
  Expect<Fits<{ text: string }, Schemas["AskIn"]>>,
];
