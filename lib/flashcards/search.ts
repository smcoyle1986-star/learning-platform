import type { Card, WordType } from "@/lib/flashcards/types";

export const SEARCH_WORD_TYPES: WordType[] = ["noun", "verb", "adjective", "phonics", "preposition"];

/** Separators describe requested items; spaces within phrases are meaningful. */
export function parseSearchTerms(input: string) {
  return input.split(/[,\n\r\t]+/u).map((term) => term.trim().replace(/\s+/gu, " ")).filter(Boolean);
}

/** PostgREST's `or` syntax has its own metacharacters. Never interpolate them. */
export function catalogQueryTerm(term: string) {
  return term.normalize("NFKC").replace(/[^\p{L}\p{N}\s'’-]/gu, " ").replace(/\s+/gu, " ").trim();
}

export function normalizeSearchTerm(term: string) {
  return term.normalize("NFKC").trim().replace(/\s+/gu, " ").toLocaleLowerCase();
}

export type SearchGroup = { term: string; matches: Card[]; suggestions: Card[] };

export function groupSearchResults(term: string, cards: Card[]): SearchGroup {
  const requested = normalizeSearchTerm(term);
  const unique = Array.from(new Map(cards.map((card) => [`${card.type}:${card.id}`, card])).values());
  return {
    term,
    matches: unique.filter((card) => normalizeSearchTerm(card.word) === requested),
    suggestions: unique.filter((card) => normalizeSearchTerm(card.word) !== requested),
  };
}

/** Conservative candidates are suggestions only; never relabel them as a match. */
export function possibleInflectionRoots(term: string) {
  const word = normalizeSearchTerm(term);
  if (!/^[\p{L}]+$/u.test(word)) return [];
  const candidates = new Set<string>();
  if (word.length > 4 && word.endsWith("ies")) candidates.add(`${word.slice(0, -3)}y`);
  if (word.length > 4 && word.endsWith("es")) candidates.add(word.slice(0, -2));
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) candidates.add(word.slice(0, -1));
  for (const suffix of ["ing", "ed"]) {
    if (word.length <= suffix.length + 2 || !word.endsWith(suffix)) continue;
    const stem = word.slice(0, -suffix.length);
    candidates.add(stem);
    candidates.add(`${stem}e`);
    if (/(.)\1$/u.test(stem)) candidates.add(stem.slice(0, -1));
  }
  return [...candidates].filter((candidate) => candidate !== word);
}

/** Billing can refresh after an auth change; stale access must not grant an action. */
export function isCurrentBillingSnapshot(access: { userId: string | null; isAuthenticated: boolean } | null, userId: string | null) {
  return Boolean(access && access.userId === userId && access.isAuthenticated === Boolean(userId));
}
