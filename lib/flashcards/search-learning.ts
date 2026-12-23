/** Local-preview learning. No account IDs or complete searches are retained. */
export type LearningPair = { original: string; suggested: string; verdict: 'promote' | 'suppress' };
export type FeedbackDecision = 'accept' | 'reject';
const WORD = /^\p{L}{3,24}$/u;
export function safeLearningWord(value: unknown): value is string {
  return typeof value === 'string' && WORD.test(value) && value === value.toLocaleLowerCase();
}

type Vote = { actor: string; decision: FeedbackDecision; at: number };
export class LocalLearningStore {
  private votes = new Map<string, Vote[]>();
  private requests = new Map<string, number[]>();
  constructor(private now: () => number = Date.now) {}
  record(actor: string, original: string, suggested: string, decision: FeedbackDecision) {
    if (!safeLearningWord(original) || !safeLearningWord(suggested) || original === suggested || !['accept', 'reject'].includes(decision)) return false;
    const now = this.now(), day = 86_400_000;
    for (const [key, times] of this.requests) { const recent = times.filter(t => now - t < day); if (recent.length) this.requests.set(key, recent); else this.requests.delete(key); }
    for (const [key, votes] of this.votes) { const recent = votes.filter(v => now - v.at < 30 * day); if (recent.length) this.votes.set(key, recent); else this.votes.delete(key); }
    const attempts = this.requests.get(actor) ?? [];
    if (attempts.length >= 25 || (this.requests.size >= 1000 && !this.requests.has(actor))) return false;
    this.requests.set(actor, [...attempts, now]);
    const key = `${original}\0${suggested}`, prior = this.votes.get(key) ?? [];
    if (prior.some(v => v.actor === actor) || (this.votes.size >= 1000 && !this.votes.has(key))) return false;
    this.votes.set(key, [...prior, { actor, decision, at: now }]);
    return true;
  }
  snapshot(): LearningPair[] {
    const cutoff = this.now() - 30 * 86_400_000;
    for (const [key, votes] of this.votes) { const recent = votes.filter(v => v.at > cutoff); if (recent.length) this.votes.set(key, recent); else this.votes.delete(key); }
    const result: LearningPair[] = [];
    for (const [key, votes] of this.votes) {
      if (votes.length < 3) continue;
      const accepts = votes.filter(v => v.decision === 'accept').length;
      const verdict = accepts >= 3 && accepts / votes.length >= .8 ? 'promote' : votes.length - accepts >= 3 && accepts / votes.length <= .2 ? 'suppress' : null;
      if (verdict) { const [original, suggested] = key.split('\0'); result.push({ original, suggested, verdict }); }
    }
    return result;
  }
}
