import type { LearningPair } from "@/lib/flashcards/search-learning";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeSearchTerm, possibleInflectionRoots } from "@/lib/flashcards/search";

const TABLES = ["nouns", "verbs", "adjectives", "phonics", "prepositions"] as const;
const PAGE_SIZE = 1000;

// These are spelling alternatives, not corrections. Keep the form the teacher entered.
const SPELLING_VARIANTS = [
  ["color", "colour"], ["colors", "colours"], ["colored", "coloured"],
  ["favorite", "favourite"], ["favorites", "favourites"], ["flavor", "flavour"],
  ["neighbor", "neighbour"], ["neighbors", "neighbours"], ["honor", "honour"],
  ["gray", "grey"], ["center", "centre"], ["centers", "centres"],
  ["meter", "metre"], ["meters", "metres"], ["liter", "litre"], ["liters", "litres"],
  ["theater", "theatre"], ["theaters", "theatres"], ["fiber", "fibre"],
  ["organize", "organise"], ["organizing", "organising"], ["organizer", "organiser"],
  ["realize", "realise"], ["realizing", "realising"], ["recognize", "recognise"],
  ["practice", "practise"], ["traveling", "travelling"], ["traveled", "travelled"],
  ["canceled", "cancelled"], ["catalog", "catalogue"], ["dialog", "dialogue"],
  ["jewelry", "jewellery"], ["pajamas", "pyjamas"], ["airplane", "aeroplane"],
] as const;
const PROTECTED_SPELLINGS = new Set<string>(SPELLING_VARIANTS.flat());

/** Return a known regional spelling without changing the teacher's query. */
export function alternativeSpelling(term: string): string | null {
  const key = normalizeSearchTerm(term);
  for (const [first, second] of SPELLING_VARIANTS) {
    if (key === first) return second;
    if (key === second) return first;
  }
  return null;
}

function vocabularyIndex(vocabulary: string[]) {
  const known = new Map<string, string>();
  for (const word of vocabulary) {
    const key = normalizeSearchTerm(word);
    if (key && !known.has(key)) known.set(key, word);
  }
  for (const [first, second] of SPELLING_VARIANTS) {
    if (known.has(first) || known.has(second)) {
      if (!known.has(first)) known.set(first, first);
      if (!known.has(second)) known.set(second, second);
    }
  }
  return known;
}

/** Vocabulary only: no user data is needed to identify possible corrections. */
export async function loadSearchVocabulary(supabase: SupabaseClient): Promise<string[]> {
  const tables = await Promise.all(TABLES.map(async (table) => {
    const words: string[] = [];
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await supabase.from(table).select("lemma").order("lemma", { ascending: true }).order("id", { ascending: true }).range(offset, offset + PAGE_SIZE - 1);
      if (error) throw error;
      const rows = data ?? [];
      words.push(...rows.flatMap((row: { lemma?: unknown }) => typeof row.lemma === "string" ? [row.lemma] : []));
      if (rows.length < PAGE_SIZE) break;
    }
    return words;
  }));
  return tables.flat();
}

export type SearchSuggestion = { original: string; suggested: string; reason: "commas" | "spelling" | "commas-and-spelling" };
export type SearchReview = { suggestions: SearchSuggestion[]; correctedTerms: string[] };

/** One edit or one adjacent transposition. Results are only suggestions. */
export function isOneTypingEdit(first: string, second: string) {
  const a = Array.from(first), b = Array.from(second);
  if (Math.abs(a.length - b.length) > 1 || first === second) return false;
  if (a.length === b.length) {
    const changes = a.map((char, index) => char === b[index] ? -1 : index).filter((index) => index >= 0);
    return changes.length === 1 || (changes.length === 2 && changes[1] === changes[0] + 1 && a[changes[0]] === b[changes[1]] && a[changes[1]] === b[changes[0]]);
  }
  const shorter = a.length < b.length ? a : b, longer = a.length < b.length ? b : a;
  let left = 0, right = 0, skipped = false;
  while (left < shorter.length && right < longer.length) {
    if (shorter[left] === longer[right]) { left += 1; right += 1; continue; }
    if (skipped) return false;
    skipped = true; right += 1;
  }
  return true;
}

/** Suggest a unique typing correction; repeated keystrokes may occur more than once. */
function correctSingleWord(key: string, known: Map<string, string>): string | null {
  if (!/^[\p{L}]+$/u.test(key) || key.length < 3 || key.length > 40 || known.has(key) || PROTECTED_SPELLINGS.has(key)) return null;
  const chars = Array.from(key), repeated = new Set<string>();
  for (let start = 0; start < chars.length;) {
    let end = start + 1;
    while (end < chars.length && chars[end] === chars[start]) end += 1;
    for (let remove = 1; remove < end - start; remove += 1) {
      const candidate = [...chars.slice(0, start), ...chars.slice(start + remove)].join("");
      if (candidate.length >= 3 && known.has(candidate)) repeated.add(candidate);
    }
    start = end;
  }
  if (repeated.size === 1) return known.get([...repeated][0])!;
  if (repeated.size > 1) return null;
  if (chars.length === 3) {
    const transposed = new Set<string>();
    for (let index = 0; index < chars.length - 1; index += 1) {
      if (chars[index] === chars[index + 1]) continue;
      const candidate = [...chars];
      [candidate[index], candidate[index + 1]] = [candidate[index + 1], candidate[index]];
      const word = candidate.join("");
      if (known.has(word)) transposed.add(word);
    }
    if (transposed.size === 1) return known.get([...transposed][0])!;
    if (transposed.size > 1) return null;
  }
  if (key.length < 4) return null;
  const possibleRoots = new Set(possibleInflectionRoots(key));
  const candidates = [...known.keys()].filter((candidate) => candidate.length >= 4 && !possibleRoots.has(candidate) && !possibleInflectionRoots(candidate).includes(key) && isOneTypingEdit(key, candidate));
  return candidates.length === 1 ? known.get(candidates[0])! : null;
}

/** Segment the complete item, preferring recognised multiword phrases. */
function segmentCatalogueWords(term: string, known: Map<string, string>, allowSpelling = false, minimumPieces = 3, allowUnknown = false) {
  const words = term.split(/\s+/u);
  if (words.length < 2 || words.length > 12) return null;
  type Segment = { pieces: string[]; corrections: number; exact: number; phraseScore: number; unknown: number };
  const memo = new Map<string, Segment[]>();
  function visit(offset: number, corrections: number): Segment[] {
    if (offset === words.length) return [{ pieces: [], corrections, exact: 0, phraseScore: 0, unknown: 0 }];
    const cacheKey = `${offset}:${corrections}`;
    const cached = memo.get(cacheKey);
    if (cached) return cached;
    const options: Segment[] = [];
    for (let end = offset + 1; end <= Math.min(words.length, offset + 5); end += 1) {
      const part = words.slice(offset, end).join(" ");
      const key = normalizeSearchTerm(part);
      const exact = known.has(key);
      const corrected = !exact && allowSpelling && end === offset + 1 ? correctSingleWord(key, known) : null;
      const unknown = allowUnknown && end === offset + 1 && !exact && !correctSingleWord(key, known);
      if (!exact && !corrected && !unknown) continue;
      for (const rest of visit(end, corrections + (corrected ? 1 : 0))) {
        options.push({ pieces: [corrected ?? part, ...rest.pieces], corrections: rest.corrections, exact: rest.exact + (exact ? 1 : 0), phraseScore: rest.phraseScore + (exact ? end - offset - 1 : 0), unknown: rest.unknown + (unknown ? 1 : 0) });
      }
    }
    memo.set(cacheKey, options);
    return options;
  }
  const options = visit(0, 0).filter(result => result.pieces.length > 1 && (!allowSpelling || result.corrections > 0) && (allowUnknown ? result.unknown === 1 && result.exact >= 2 : result.unknown === 0));
  if (!options.length) return null;
  // Prefer a real catalogue phrase to a split into its constituent words. If
  // equally strong interpretations remain, preserve the original phrase.
  const bestPhrase = Math.max(...options.map(option => option.phraseScore));
  const phraseOptions = options.filter(option => option.phraseScore === bestPhrase);
  const fewestCorrections = Math.min(...phraseOptions.map(option => option.corrections));
  const best = phraseOptions.filter(option => option.corrections === fewestCorrections);
  if (best.length !== 1) return null;
  // Three independently unambiguous typos can themselves be list evidence.
  // Shorter strings still require an exact catalogue item to avoid guessing.
  if (allowSpelling && (best[0].pieces.length < minimumPieces || (best[0].exact < 1 && best[0].pieces.length < 3))) return null;
  return best[0].pieces;
}

export function buildSearchReview(terms: string[], vocabulary: string[]): SearchReview {
  const known = vocabularyIndex(vocabulary);
  const suggestions: SearchSuggestion[] = [], correctedTerms: string[] = [];
  // A distinct, credibly misspelled list item can provide context just as an
  // exact item can; assess all items before deciding whether to split any one.
  const listEvidence = terms.map(term => {
    const key = normalizeSearchTerm(term);
    return known.has(key) || PROTECTED_SPELLINGS.has(key) || Boolean(correctSingleWord(key, known));
  });
  const evidenceCount = listEvidence.filter(Boolean).length;
  for (const [index, term] of terms.entries()) {
    const key = normalizeSearchTerm(term);
    const hasNeighbour = evidenceCount - (listEvidence[index] ? 1 : 0) > 0;
    // Exact vocabulary and unsupported punctuation are always left as entered.
    if (!key || known.has(key) || PROTECTED_SPELLINGS.has(key) || !/^[\p{L}\p{N}\s'’-]+$/u.test(term)) { correctedTerms.push(term); continue; }
    const pieces = segmentCatalogueWords(term, known);
    // A lone two-word phrase is ambiguous; a separated list with a known neighbour is stronger evidence.
    if (pieces && ((terms.length === 1 && pieces.length >= 3) || (terms.length > 1 && hasNeighbour))) {
      suggestions.push({ original: term, suggested: pieces.join(", "), reason: "commas" });
      correctedTerms.push(...pieces);
      continue;
    }
    // A partial catalogue can omit a perfectly valid word. In a separated
    // list, two recognised items can establish missing commas around one
    // unfamiliar word. Keep that word verbatim and require confirmation.
    const partial = terms.length > 1 && hasNeighbour ? segmentCatalogueWords(term, known, false, 3, true) : null;
    if (partial && partial.length >= 3) {
      suggestions.push({ original: term, suggested: partial.join(", "), reason: "commas" });
      correctedTerms.push(...partial);
      continue;
    }
    // A spelling error within a likely list is considered only when all the
    // other segments are known and the complete interpretation is unique.
    const hasKnownNeighbour = terms.length > 1 && hasNeighbour;
    const mixed = segmentCatalogueWords(term, known, true, hasKnownNeighbour ? 2 : 3);
    if (mixed && (terms.length === 1 || hasNeighbour)) {
      suggestions.push({ original: term, suggested: mixed.join(", "), reason: "commas-and-spelling" });
      correctedTerms.push(...mixed);
      continue;
    }
    const corrected = correctSingleWord(key, known);
    if (corrected) {
      suggestions.push({ original: term, suggested: corrected, reason: "spelling" });
      correctedTerms.push(corrected);
      continue;
    }
    correctedTerms.push(term);
  }
  return { suggestions, correctedTerms };
}

/** Apply only aggregated, high-confidence local feedback; never change a known term. */
export function applyLearnedReview(terms: string[], vocabulary: string[], review: SearchReview, learned: LearningPair[]): SearchReview {
  const known = new Set([...vocabularyIndex(vocabulary).keys(), ...PROTECTED_SPELLINGS]);
  const suggestions: SearchSuggestion[] = [], correctedTerms: string[] = [];
  for (const term of terms) {
    const key = normalizeSearchTerm(term);
    let suggestion = review.suggestions.find(s => s.original === term);
    if (suggestion?.reason === 'spelling' && learned.some(p => p.original === key && p.suggested === normalizeSearchTerm(suggestion!.suggested) && p.verdict === 'suppress')) suggestion = undefined;
    else if (!suggestion && !known.has(key)) {
      const candidates = learned.filter(p => p.original === key && p.verdict === 'promote' && known.has(p.suggested) && isOneTypingEdit(key, p.suggested) && !possibleInflectionRoots(key).includes(p.suggested) && !possibleInflectionRoots(p.suggested).includes(key));
      if (candidates.length === 1) suggestion = { original: term, suggested: candidates[0].suggested, reason: 'spelling' };
    }
    if (suggestion) { suggestions.push(suggestion); correctedTerms.push(...(suggestion.reason !== 'spelling' ? suggestion.suggested.split(', ') : [suggestion.suggested])); }
    else correctedTerms.push(term);
  }
  return { suggestions, correctedTerms };
}
