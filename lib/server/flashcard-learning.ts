import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { getSupabaseAdmin } from '@/lib/server/supabase-admin';
import { learningConfiguredForEnv, learningEnabledForEnv } from '@/lib/flashcards/learning-environment';
import { loadSearchVocabulary } from '@/lib/flashcards/search-review';

export const GUEST_COOKIE = 'classendo-learning-guest';
export const GRANT_COOKIE = 'classendo-learning-grant';
export function learningConfigured() { return learningConfiguredForEnv(process.env); }
export function learningEnabled() { return learningEnabledForEnv(process.env); }
function mac(value: string) { return createHmac('sha256', Buffer.from(process.env.FLASHCARD_LEARNING_HMAC_SECRET!, 'base64url')).update(value).digest('hex'); }
export function actorKey(kind: 'guest' | 'account', id: string) { return mac(`actor:${kind}:${id}`); }
export function guestCookie(value?: string): { id: string; cookie: string; fresh: boolean } {
  if (value && /^[0-9a-f]{64}\.[0-9a-f]{64}$/.test(value)) {
    const [id, signature] = value.split('.'), expected = mac(`guest-cookie:${id}`);
    if (timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'))) return { id, cookie: value, fresh: false };
  }
  const id = randomBytes(32).toString('hex');
  return { id, cookie: `${id}.${mac(`guest-cookie:${id}`)}`, fresh: true };
}
export function createConsentGrant() {
  const issued = String(Date.now());
  return `${issued}.${mac(`consent:${issued}`)}`;
}
export function validConsentGrant(value?: string): string | null {
  if (!value || !/^\d{13}\.[0-9a-f]{64}$/.test(value)) return null;
  const [issued, signature] = value.split('.');
  const time = Number(issued), expected = mac(`consent:${issued}`);
  if (time > Date.now() + 60_000 || time < Date.now() - 30 * 86400_000 || !timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'))) return null;
  return new Date(time).toISOString();
}
export function verifiedGuest(value?: string): string | null {
  if (!value) return null;
  const result = guestCookie(value);
  return result.fresh ? null : result.id;
}
let cachedVocabulary: { words: string[]; at: number } | null = null;
let pendingVocabulary: Promise<string[]> | null = null;
export async function publicVocabulary() {
  if (cachedVocabulary && Date.now() - cachedVocabulary.at < 5 * 60_000) return cachedVocabulary.words;
  if (!pendingVocabulary) {
    const pending = loadSearchVocabulary(getSupabaseAdmin()).then(words => {
      cachedVocabulary = { words, at: Date.now() };
      return words;
    }).finally(() => { if (pendingVocabulary === pending) pendingVocabulary = null; });
    pendingVocabulary = pending;
  }
  return pendingVocabulary;
}
export async function learningRpc(name: string, args: Record<string, unknown> = {}) {
  const { data, error } = await getSupabaseAdmin().rpc(name, args);
  if (error) throw error;
  return data;
}
