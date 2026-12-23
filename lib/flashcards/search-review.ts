import type { LearningPair } from "@/lib/flashcards/search-learning";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeSearchTerm, possibleInflectionRoots } from "@/lib/flashcards/search";

const TABLES = ["nouns", "verbs", "adjectives", "phonics", "prepositions"] as const;
const PAGE_SIZE = 1000;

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

export type SearchSuggestion = { original: string; suggested: string; reason: "commas" | "spelling" };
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

/** Only split where the entire input has one unambiguous catalogue segmentation. */
function segmentCatalogueWords(term: string, known: Map<string, string>) {
  const words = term.split(/\s+/u);
  if (words.length < 2 || words.length > 12) return null;
  const memo = new Map<number, string[][]>();
  function visit(offset: number): string[][] {
    if (offset === words.length) return [[]];
    const cached = memo.get(offset);
    if (cached) return cached;
    const options: string[][] = [];
    for (let end = offset + 1; end <= Math.min(words.length, offset + 5); end += 1) {
      const part = words.slice(offset, end).join(" ");
      if (!known.has(normalizeSearchTerm(part))) continue;
      for (const rest of visit(end)) {
        options.push([part, ...rest]);
        if (options.length > 1) break;
      }
      if (options.length > 1) break;
    }
    memo.set(offset, options);
    return options;
  }
  const options = visit(0).filter((parts) => parts.length > 1);
  return options.length === 1 ? options[0] : null;
}

export function buildSearchReview(terms: string[], vocabulary: string[]): SearchReview {
  const known = new Map<string, string>();
  for (const word of vocabulary) {
    const key = normalizeSearchTerm(word);
    if (key && !known.has(key)) known.set(key, word);
  }
  const suggestions: SearchSuggestion[] = [], correctedTerms: string[] = [];
  const knownTermCount = terms.filter((term) => known.has(normalizeSearchTerm(term))).length;
  for (const term of terms) {
    const key = normalizeSearchTerm(term);
    // Exact vocabulary and unsupported punctuation are always left as entered.
    if (!key || known.has(key) || !/^[\p{L}\p{N}\s'’-]+$/u.test(term)) { correctedTerms.push(term); continue; }
    const pieces = segmentCatalogueWords(term, known);
    // A lone two-word phrase is ambiguous; a separated list with a known neighbour is stronger evidence.
    if (pieces && ((terms.length === 1 && pieces.length >= 3) || (terms.length > 1 && knownTermCount > 0))) {
      suggestions.push({ original: term, suggested: pieces.join(", "), reason: "commas" });
      correctedTerms.push(...pieces);
      continue;
    }
    // A doubled key or an adjacent transposition can identify a short word without
    // treating every one-letter difference between valid short words as a typo.
    if (/^[\p{L}]+$/u.test(key) && key.length >= 3 && key.length <= 40) {
      const characters = Array.from(key);
      const doubled = new Set<string>();
      for (let index = 1; index < characters.length; index += 1) {
        if (characters[index] !== characters[index - 1]) continue;
        const candidate = characters.filter((_, position) => position !== index).join("");
        if (candidate.length >= 3 && known.has(candidate)) doubled.add(candidate);
      }
      if (doubled.size === 1) {
        const suggested = known.get([...doubled][0])!;
        suggestions.push({ original: term, suggested, reason: "spelling" });
        correctedTerms.push(suggested);
        continue;
      }
      if (doubled.size > 1) { correctedTerms.push(term); continue; }
      if (characters.length === 3) {
        const transposed = new Set<string>();
        for (let index = 0; index < characters.length - 1; index += 1) {
          if (characters[index] === characters[index + 1]) continue;
          const candidate = [...characters];
          [candidate[index], candidate[index + 1]] = [candidate[index + 1], candidate[index]];
          const word = candidate.join("");
          if (known.has(word)) transposed.add(word);
        }
        if (transposed.size === 1) {
          const suggested = known.get([...transposed][0])!;
          suggestions.push({ original: term, suggested, reason: "spelling" });
          correctedTerms.push(suggested);
          continue;
        }
        if (transposed.size > 1) { correctedTerms.push(term); continue; }
      }
    }
    // Avoid aggressive guesses for short terms and display every change for consent.
    if (key.length >= 4 && key.length <= 40) {
      const possibleRoots = new Set(possibleInflectionRoots(key));
      const candidates = [...known.keys()].filter((candidate) => candidate.length >= 4 && !possibleRoots.has(candidate) && !possibleInflectionRoots(candidate).includes(key) && isOneTypingEdit(key, candidate));
      if (candidates.length === 1) {
        const suggested = known.get(candidates[0])!;
        suggestions.push({ original: term, suggested, reason: "spelling" });
        correctedTerms.push(suggested);
        continue;
      }
    }
    correctedTerms.push(term);
  }
  return { suggestions, correctedTerms };
}

/** Apply only aggregated, high-confidence local feedback; never change a known term. */
export function applyLearnedReview(terms: string[], vocabulary: string[], review: SearchReview, learned: LearningPair[]): SearchReview {
  const known = new Set(vocabulary.map(normalizeSearchTerm));
  const suggestions: SearchSuggestion[] = [], correctedTerms: string[] = [];
  for (const term of terms) {
    const key = normalizeSearchTerm(term);
    let suggestion = review.suggestions.find(s => s.original === term);
    if (suggestion?.reason === 'spelling' && learned.some(p => p.original === key && p.suggested === normalizeSearchTerm(suggestion!.suggested) && p.verdict === 'suppress')) suggestion = undefined;
    else if (!suggestion && !known.has(key)) {
      const candidates = learned.filter(p => p.original === key && p.verdict === 'promote' && known.has(p.suggested) && isOneTypingEdit(key, p.suggested) && !possibleInflectionRoots(key).includes(p.suggested) && !possibleInflectionRoots(p.suggested).includes(key));
      if (candidates.length === 1) suggestion = { original: term, suggested: candidates[0].suggested, reason: 'spelling' };
    }
    if (suggestion) { suggestions.push(suggestion); correctedTerms.push(...(suggestion.reason === 'commas' ? suggestion.suggested.split(', ') : [suggestion.suggested])); }
    else correctedTerms.push(term);
  }
  return { suggestions, correctedTerms };
}
