import { applyLearnedReview, buildSearchReview } from '@/lib/flashcards/search-review';
import type { LearningPair } from '@/lib/flashcards/search-learning';
import { safeLearningWord, type FeedbackDecision } from '@/lib/flashcards/search-learning';

export type FeedbackPair = { original: string; suggested: string };
export function parseLearningFeedback(value: unknown): { decision: FeedbackDecision; pairs: FeedbackPair[] } | null {
  if (!value || typeof value !== 'object') return null;
  const body = value as Record<string, unknown>;
  if ((body.decision !== 'accept' && body.decision !== 'reject') || !Array.isArray(body.pairs) || body.pairs.length < 1 || body.pairs.length > 10 || (body.decision === 'reject' && body.pairs.length !== 1)) return null;
  const pairs: FeedbackPair[] = [];
  for (const item of body.pairs) {
    if (!item || typeof item !== 'object') return null;
    const pair = item as Record<string, unknown>;
    if (!safeLearningWord(pair.original) || !safeLearningWord(pair.suggested) || pair.original === pair.suggested) return null;
    pairs.push({ original: pair.original, suggested: pair.suggested });
  }
  if (new Set(pairs.map(p => `${p.original}\0${p.suggested}`)).size !== pairs.length) return null;
  return { decision: body.decision, pairs };
}
/** Only a currently offered suggestion based on public vocabulary and approved aggregates can be recorded. */
export function validPublicFeedback(pair: FeedbackPair, vocabulary: string[], learned: LearningPair[] = []): boolean {
  const base = buildSearchReview([pair.original], vocabulary);
  const result = applyLearnedReview([pair.original], vocabulary, base, learned);
  return result.suggestions.length === 1 && result.suggestions[0].reason === 'spelling' && result.suggestions[0].suggested.toLocaleLowerCase() === pair.suggested;
}
export function sameOrigin(origin: string | null, host: string | null, requireHttps = false): boolean {
  if (!origin || !host) return false;
  try { const url = new URL(origin); return ['http:', 'https:'].includes(url.protocol) && (!requireHttps || url.protocol === 'https:') && url.origin === origin && url.host === host; } catch { return false; }
}

/** Reject oversized streams without buffering an unbounded request body. */
export async function readBoundedBody(request: Request, limit = 4096): Promise<string | null> {
  if (!request.body) return null;
  const reader = request.body.getReader(), chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}
