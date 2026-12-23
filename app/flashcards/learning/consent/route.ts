import { NextRequest, NextResponse } from 'next/server';
import { sameOrigin } from '@/lib/flashcards/learning-policy';
import { GRANT_COOKIE, createConsentGrant, learningEnabled } from '@/lib/server/flashcard-learning';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: NextRequest) {
  if (!learningEnabled()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request.headers.get('origin'), request.headers.get('host'), process.env.NODE_ENV === 'production') || request.cookies.get('classendo-analytics-consent')?.value !== 'accepted-v2' || request.headers.get('dnt') === '1' || request.headers.get('sec-gpc') === '1') return new NextResponse(null, { status: 403 });
  const response = new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  response.cookies.set(GRANT_COOKIE, createConsentGrant(), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 30 * 86400 });
  return response;
}
