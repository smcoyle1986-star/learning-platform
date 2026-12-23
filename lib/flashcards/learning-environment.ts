/** Do not allow a misconfigured candidate to write to another project's database. */
export function validLearningEnvironment(env: Record<string, string | undefined>): boolean {
  let url: URL;
  try { url = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? ''); } catch { return false; }
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) return false;
  if (env.CLASSENDO_ENV === 'test' && env.NEXT_PUBLIC_CLASSENDO_ENV === 'test' && env.NODE_ENV !== 'production') return url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname);
  if (env.CLASSENDO_ENV === 'staging' && env.NEXT_PUBLIC_CLASSENDO_ENV === 'staging' && env.VERCEL_ENV === 'preview') return url.origin === 'https://abtlfkrxdxbhgkjgqxiu.supabase.co';
  if (env.CLASSENDO_ENV === 'production' && env.NEXT_PUBLIC_CLASSENDO_ENV === 'production' && env.VERCEL_ENV === 'production') return url.origin === 'https://tsccyjrniiamnwgrtvpw.supabase.co';
  return false;
}

export function learningConfiguredForEnv(env: Record<string, string | undefined>): boolean {
  const secret = env.FLASHCARD_LEARNING_HMAC_SECRET ?? '';
  return validLearningEnvironment(env) && /^[A-Za-z0-9_-]{43,}$/.test(secret) && Buffer.from(secret, 'base64url').length >= 32;
}
export function learningEnabledForEnv(env: Record<string, string | undefined>): boolean {
  return learningConfiguredForEnv(env) && Boolean(env.CRON_SECRET?.trim()) && env.FLASHCARD_LEARNING_ENABLED === 'true' && env.NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED === 'true';
}
