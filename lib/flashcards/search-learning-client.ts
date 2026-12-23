'use client';
import { hasAnalyticsConsent } from '@/lib/privacy/consent';
import { getAnalyticsAnonymousId } from '@/lib/analytics/client';
import { supabase } from '@/lib/supabase/client';
import type { SearchSuggestion } from '@/lib/flashcards/search-review';
import type { LearningPair } from '@/lib/flashcards/search-learning';

// The shared store is deliberately available only in the disposable local fixture.
const enabled = () => process.env.NEXT_PUBLIC_CLASSENDO_ENV === 'local' && typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(location.hostname);
export async function readLearnedSuggestions(): Promise<LearningPair[]> {
  if (!enabled()) return [];
  try { const r = await fetch('/flashcards/learning', { cache: 'no-store', signal: AbortSignal.timeout(1500) }); return r.ok ? (await r.json()).pairs : []; } catch { return []; }
}
export async function recordSuggestionFeedback(suggestions: SearchSuggestion[], decision: 'accept' | 'reject', expectedUserId: string | null) {
  if (!enabled() || !hasAnalyticsConsent() || navigator.doNotTrack === '1') return;
  // A group rejection cannot identify which suggestion the teacher disagreed with.
  if (decision === 'reject' && suggestions.length !== 1) return;
  const eligible = suggestions.filter(s => s.reason === 'spelling' && /^\p{L}{3,24}$/u.test(s.original) && /^\p{L}{3,24}$/u.test(s.suggested));
  if (!eligible.length) return;
  try {
    const { data } = await supabase.auth.getSession();
    if (!hasAnalyticsConsent() || (data.session?.user.id ?? null) !== expectedUserId) return;
    const anonymousId = data.session ? null : getAnalyticsAnonymousId();
    if (!data.session && !anonymousId) return;
    await fetch('/flashcards/learning', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', ...(data.session?.access_token ? { Authorization: `Bearer ${data.session.access_token}` } : {}) }, body: JSON.stringify({ anonymousId, decision, pairs: eligible.map(s => ({ original: s.original.toLocaleLowerCase(), suggested: s.suggested.toLocaleLowerCase() })) }) });
  } catch { /* Search must work even when feedback is unavailable. */ }
}
