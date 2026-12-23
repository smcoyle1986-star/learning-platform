'use client';
import { hasAnalyticsConsent } from '@/lib/privacy/consent';
import { getAnalyticsAnonymousId } from '@/lib/analytics/client';
import { supabase } from '@/lib/supabase/client';
import type { SearchSuggestion } from '@/lib/flashcards/search-review';
import { addPendingWithdrawal, pendingWithdrawalOwners, removePendingWithdrawal } from '@/lib/flashcards/learning-withdrawal';
import type { LearningPair } from '@/lib/flashcards/search-learning';

// The shared store is deliberately available only in the disposable local fixture.
const fixture = () => process.env.NEXT_PUBLIC_CLASSENDO_ENV === 'local' && typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(location.hostname);
const enabled = () => fixture() || (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED === 'true');
const USED_KEY = 'classendo-learning-previously-used';
function mayHavePriorFeedback() { try { return localStorage.getItem(USED_KEY) === 'yes'; } catch { return false; } }
export async function readLearnedSuggestions(): Promise<LearningPair[]> {
  if (!enabled()) return [];
  try { const r = await fetch('/flashcards/learning', { cache: 'no-store', signal: AbortSignal.timeout(1500) }); if (!r.ok) return []; const data = await r.json(); return Array.isArray(data.pairs) ? data.pairs : []; } catch { return []; }
}
export async function recordSuggestionFeedback(suggestions: SearchSuggestion[], decision: 'accept' | 'reject', expectedUserId: string | null) {
  if (!enabled() || !hasAnalyticsConsent() || (navigator.doNotTrack === '1' || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true)) return;
  // A group rejection cannot identify which suggestion the teacher disagreed with.
  if (decision === 'reject' && suggestions.length !== 1) return;
  const eligible = suggestions.filter(s => s.reason === 'spelling' && /^\p{L}{3,24}$/u.test(s.original) && /^\p{L}{3,24}$/u.test(s.suggested)).slice(0, 10);
  if (!eligible.length) return;
  try {
    const { data } = await supabase.auth.getSession();
    if (!hasAnalyticsConsent() || (data.session?.user.id ?? null) !== expectedUserId) return;
    const anonymousId = fixture() && !data.session ? getAnalyticsAnonymousId() : null;
    if (fixture() && !data.session && !anonymousId) return;
    if (!fixture()) {
      const grant = await fetch('/flashcards/learning/consent', { method: 'POST', signal: AbortSignal.timeout(1500) });
      if (!grant.ok || !hasAnalyticsConsent()) return;
      try { localStorage.setItem(USED_KEY, 'yes'); } catch { /* feedback remains optional */ }
    }
    await fetch('/flashcards/learning', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', ...(data.session?.access_token ? { Authorization: `Bearer ${data.session.access_token}` } : {}) }, body: JSON.stringify({ anonymousId, decision, pairs: eligible.map(s => ({ original: s.original.toLocaleLowerCase(), suggested: s.suggested.toLocaleLowerCase() })) }) });
  } catch { /* Search must work even when feedback is unavailable. */ }
}


const WITHDRAW_KEY = 'classendo-learning-withdraw-pending';
async function sendWithdrawal(owner: string | null): Promise<boolean> {
  try {
    const { data } = await supabase.auth.getSession();
    if ((data.session?.user.id ?? null) !== owner) return false;
    const response = await fetch('/flashcards/learning', { method: 'DELETE', keepalive: true, headers: data.session?.access_token ? { Authorization: `Bearer ${data.session.access_token}` } : {} });
    return response.ok;
  } catch { return false; }
}
/** Keep failed withdrawal requests for retry when the same account is active. */
export async function withdrawLearningFeedback(owner: string | null | undefined) {
  if (typeof window === 'undefined' || fixture() || (!enabled() && !mayHavePriorFeedback())) return;
  if (owner === undefined) {
    try { owner = (await supabase.auth.getSession()).data.session?.user.id ?? null; } catch { return; }
  }
  try { localStorage.setItem(WITHDRAW_KEY, addPendingWithdrawal(localStorage.getItem(WITHDRAW_KEY), owner)); } catch { /* still attempt deletion */ }
  if (await sendWithdrawal(owner)) {
    try {
      const remaining = removePendingWithdrawal(localStorage.getItem(WITHDRAW_KEY), owner);
      if (pendingWithdrawalOwners(remaining).length) localStorage.setItem(WITHDRAW_KEY, remaining);
      else localStorage.removeItem(WITHDRAW_KEY);
    } catch { /* unavailable */ }
  }
}
export async function retryLearningWithdrawal(owner: string | null) {
  if (typeof window === 'undefined' || fixture() || (!enabled() && !mayHavePriorFeedback())) return;
  try {
    const value = localStorage.getItem(WITHDRAW_KEY);
    if (!pendingWithdrawalOwners(value).includes(owner)) return;
    if (await sendWithdrawal(owner)) {
      const remaining = removePendingWithdrawal(localStorage.getItem(WITHDRAW_KEY), owner);
      if (pendingWithdrawalOwners(remaining).length) localStorage.setItem(WITHDRAW_KEY, remaining);
      else localStorage.removeItem(WITHDRAW_KEY);
    }
  } catch { /* retry on a later visit */ }
}
