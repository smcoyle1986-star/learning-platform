import { NextResponse } from 'next/server';
import { learningConfigured, learningRpc } from '@/lib/server/flashcard-learning';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  if (!learningConfigured()) return new NextResponse(null, { status: 204 });
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new NextResponse(null, { status: 401 });
  try { await learningRpc('flashcard_learning_expire'); return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return new NextResponse(null, { status: 503 }); }
}
