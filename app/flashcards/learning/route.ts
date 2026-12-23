import { createHmac, randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { LocalLearningStore, safeLearningWord, type FeedbackDecision, type LearningPair } from '@/lib/flashcards/search-learning';
import { getRequestUser } from '@/lib/server/request-auth';
import { GUEST_COOKIE, GRANT_COOKIE, actorKey, guestCookie, learningConfigured, learningEnabled, learningRpc, publicVocabulary, validConsentGrant, verifiedGuest } from '@/lib/server/flashcard-learning';
import { parseLearningFeedback, readBoundedBody, sameOrigin, validPublicFeedback } from '@/lib/flashcards/learning-policy';
import { isOneTypingEdit } from '@/lib/flashcards/search-review';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const state = globalThis as typeof globalThis & { __localFlashcardLearning?: { store: LocalLearningStore; salt: Buffer } };
const local = state.__localFlashcardLearning ??= { store: new LocalLearningStore(), salt: randomBytes(32) };
let snapshotCache: { pairs: unknown; at: number } | null = null;
let snapshotPending: Promise<unknown> | null = null;
let snapshotRevision = 0;
async function cachedSnapshot(): Promise<unknown> {
  if (snapshotCache && Date.now() - snapshotCache.at < 10_000) return snapshotCache.pairs;
  const revision = snapshotRevision;
  if (!snapshotPending) {
    const pending = learningRpc('flashcard_learning_snapshot').finally(() => { if (snapshotPending === pending) snapshotPending = null; });
    snapshotPending = pending;
  }
  const pairs = await snapshotPending;
  if (revision !== snapshotRevision) return cachedSnapshot();
  if (!Array.isArray(pairs)) throw new Error('Invalid snapshot');
  snapshotCache = { pairs, at: Date.now() };
  return pairs;
}
function invalidateSnapshot() { snapshotRevision += 1; snapshotCache = null; snapshotPending = null; }
function fixtureOnly(request: NextRequest) {
  return process.env.CLASSENDO_ENV === 'local' && process.env.NEXT_PUBLIC_CLASSENDO_ENV === 'local' && process.env.NEXT_PUBLIC_SUPABASE_URL === 'http://127.0.0.1:3201' && ['127.0.0.1', 'localhost'].includes(request.nextUrl.hostname);
}
export async function GET(request: NextRequest) {
  if (fixtureOnly(request)) return NextResponse.json({ pairs: local.store.snapshot() }, { headers: { 'Cache-Control': 'no-store' } });
  if (!learningEnabled()) return new NextResponse(null, { status: 404 });
  try { const pairs = await cachedSnapshot(); return NextResponse.json({ pairs }, { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return new NextResponse(null, { status: 503 }); }
}
export async function POST(request: NextRequest) {
  if (!fixtureOnly(request)) return persistentPost(request);
  const origin = request.headers.get('origin');
  if (!origin || !['http://127.0.0.1:3200', 'http://localhost:3200'].includes(origin) || new URL(origin).host !== request.headers.get('host') || Number(request.headers.get('content-length') ?? 0) > 4096) return new NextResponse(null, { status: 403 });
  try {
    const body = await request.json();
    if (!['accept', 'reject'].includes(body.decision) || !Array.isArray(body.pairs) || body.pairs.length > 10) return new NextResponse(null, { status: 400 });
    const token = request.headers.get('authorization');
    let identity: string;
    if (token) {
      const res = await fetch('http://127.0.0.1:3201/auth/v1/user', { headers: { authorization: token, apikey: 'synthetic-anon' }, cache: 'no-store' });
      if (!res.ok) return new NextResponse(null, { status: 401 });
      const user = await res.json();
      if (!/^00000000-0000-4000-8000-000000000(?:111|222)$/.test(user.id)) return new NextResponse(null, { status: 401 });
      identity = `account:${user.id}`;
    } else {
      if (typeof body.anonymousId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.anonymousId)) return new NextResponse(null, { status: 400 });
      identity = `guest:${body.anonymousId}`;
    }
    const actor = createHmac('sha256', local.salt).update(identity).digest('hex');
    // Validate against public synthetic vocabulary, never a user's uploads.
    const responses = await Promise.all(['nouns', 'verbs', 'adjectives', 'phonics', 'prepositions'].map(t => fetch(`http://127.0.0.1:3201/rest/v1/${t}?select=lemma`, { cache: 'no-store' })));
    if (responses.some(r => !r.ok)) return new NextResponse(null, { status: 503 });
    const known = new Set((await Promise.all(responses.map(r => r.json()))).flat().map((row: { lemma?: string }) => row.lemma?.toLocaleLowerCase()));
    for (const pair of body.pairs) {
      if (safeLearningWord(pair.original) && safeLearningWord(pair.suggested) && !known.has(pair.original) && known.has(pair.suggested) && isOneTypingEdit(pair.original, pair.suggested)) local.store.record(actor, pair.original, pair.suggested, body.decision as FeedbackDecision);
    }
    return new NextResponse(null, { status: 204 });
  } catch { return new NextResponse(null, { status: 400 }); }
}


async function persistentPost(request: NextRequest) {
  if (!learningEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request.headers.get('origin'), request.headers.get('host'), process.env.NODE_ENV === 'production')) return new NextResponse(null, { status: 403 });
  if (request.cookies.get('classendo-analytics-consent')?.value !== 'accepted-v2' || request.headers.get('dnt') === '1' || request.headers.get('sec-gpc') === '1') return new NextResponse(null, { status: 403 });
  const grant = validConsentGrant(request.cookies.get(GRANT_COOKIE)?.value);
  if (!grant) return new NextResponse(null, { status: 403 });
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json') || Number(request.headers.get('content-length') ?? 0) > 4096) return new NextResponse(null, { status: 400 });
  try {
    const raw = await readBoundedBody(request);
    if (raw === null) return new NextResponse(null, { status: 413 });
    const feedback = parseLearningFeedback(JSON.parse(raw));
    if (!feedback) return new NextResponse(null, { status: 400 });
    const user = await getRequestUser(request);
    // Unverified accounts may contribute, but their influence is capped like a guest.
    const kind = user?.email_confirmed_at ? 'account' : 'guest';
    const guest = user ? null : guestCookie(request.cookies.get(GUEST_COOKIE)?.value);
    const actor = actorKey(user ? 'account' : 'guest', user?.id ?? guest!.id);
    const [vocabulary, learned] = await Promise.all([publicVocabulary(), cachedSnapshot()]);
    if (feedback.pairs.some(pair => !validPublicFeedback(pair, vocabulary, learned as LearningPair[]))) return new NextResponse(null, { status: 400 });
    for (const pair of feedback.pairs) await learningRpc('flashcard_learning_record', { p_actor: actor, p_kind: kind, p_original: pair.original, p_suggested: pair.suggested, p_decision: feedback.decision, p_granted: grant });
    invalidateSnapshot();
    const response = new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
    if (guest?.fresh) response.cookies.set(GUEST_COOKIE, guest.cookie, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 30 * 86400 });
    return response;
  } catch { return new NextResponse(null, { status: 503 }); }
}

/** Withdrawal is allowed even when collection is switched off. */
export async function DELETE(request: NextRequest) {
  if (!learningConfigured() || fixtureOnly(request)) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request.headers.get('origin'), request.headers.get('host'), process.env.NODE_ENV === 'production')) return new NextResponse(null, { status: 403 });
  try {
    const user = await getRequestUser(request);
    const guest = verifiedGuest(request.cookies.get(GUEST_COOKIE)?.value);
    const actors = [...(user ? [actorKey('account', user.id)] : []), ...(guest ? [actorKey('guest', guest)] : [])];
    if (actors.length) await learningRpc('flashcard_learning_withdraw', { p_actors: actors, p_has_grant: Boolean(validConsentGrant(request.cookies.get(GRANT_COOKIE)?.value)) });
    invalidateSnapshot();
    const response = new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
    response.cookies.set(GRANT_COOKIE, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
    response.cookies.set(GUEST_COOKIE, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
    return response;
  } catch { return new NextResponse(null, { status: 503 }); }
}
