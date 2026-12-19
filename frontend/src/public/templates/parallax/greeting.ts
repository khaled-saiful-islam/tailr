/**
 * The opening "hello", said in the languages the person actually speaks.
 * A language we don't know a greeting for is left out; with fewer than two
 * greetings the intro is skipped, so nobody is greeted in a language they don't speak.
 */
import type { PublicPage } from "../../types";

/** Checked in order, so "Bahasa Indonesia" is Indonesian before "Bahasa" is Malay. */
const GREETINGS: readonly (readonly [RegExp, string])[] = [
  [/english/i, "Hello"],
  [/indonesia/i, "Halo"],
  [/malay|melayu|bahasa/i, "Hai"],
  [/cantonese/i, "你好"],
  [/hokkien/i, "汝好"],
  [/mandarin|chinese|中文|华语/i, "你好"],
  [/tamil/i, "வணக்கம்"],
  [/hindi/i, "नमस्ते"],
  [/bengali|bangla/i, "নমস্কার"],
  [/punjabi/i, "ਸਤ ਸ੍ਰੀ ਅਕਾਲ"],
  [/telugu/i, "నమస్కారం"],
  [/urdu/i, "السلام علیکم"],
  [/arabic/i, "مرحبا"],
  [/persian|farsi/i, "سلام"],
  [/japanese/i, "こんにちは"],
  [/korean/i, "안녕하세요"],
  [/thai/i, "สวัสดี"],
  [/vietnamese/i, "Xin chào"],
  [/tagalog|filipino/i, "Kumusta"],
  [/spanish/i, "Hola"],
  [/portuguese/i, "Olá"],
  [/french/i, "Bonjour"],
  [/german/i, "Hallo"],
  [/dutch/i, "Hallo"],
  [/italian/i, "Ciao"],
  [/russian/i, "Привет"],
  [/turkish/i, "Merhaba"],
];

/** One greeting per language the person lists, in their order, without repeats. */
export function greetings(languages: PublicPage["languages"]): string[] {
  const found = languages
    .map(({ name }) => GREETINGS.find(([pattern]) => pattern.test(name))?.[1])
    .filter((word): word is string => Boolean(word));
  return [...new Set(found)];
}

/** The intro plays only when there are at least two greetings to say. */
export function introWords(page: PublicPage): string[] {
  if (page.hidden_sections.includes("languages")) return [];
  const words = greetings(page.languages);
  return words.length >= 2 ? words : [];
}
