import { createHmac, randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { LocalLearningStore, safeLearningWord, type FeedbackDecision } from '@/lib/flashcards/search-learning';
import { isOneTypingEdit } from '@/lib/flashcards/search-review';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const state = globalThis as typeof globalThis & { __localFlashcardLearning?: { store: LocalLearningStore; salt: Buffer } };
const local = state.__localFlashcardLearning ??= { store: new LocalLearningStore(), salt: randomBytes(32) };
function fixtureOnly(request: NextRequest) {
  return process.env.CLASSENDO_ENV === 'local' && process.env.NEXT_PUBLIC_CLASSENDO_ENV === 'local' && process.env.NEXT_PUBLIC_SUPABASE_URL === 'http://127.0.0.1:3201' && ['127.0.0.1', 'localhost'].includes(request.nextUrl.hostname);
}
export async function GET(request: NextRequest) {
  if (!fixtureOnly(request)) return new NextResponse(null, { status: 404 });
  return NextResponse.json({ pairs: local.store.snapshot() }, { headers: { 'Cache-Control': 'no-store' } });
}
export async function POST(request: NextRequest) {
  if (!fixtureOnly(request)) return new NextResponse(null, { status: 404 });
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
