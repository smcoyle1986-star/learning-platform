import { execFileSync } from 'node:child_process';

const accounts = new Set(['free', 'premium', 'unverified']);
export function stagingTestCredentials(kind) {
  if (!accounts.has(kind)) throw new Error('Unknown staging test account');
  // Keep secrets in Keychain and out of logs, traces and repository files.
  const password = execFileSync('security', [
    'find-generic-password', '-s', 'classendo-staging-qa', '-a', kind, '-w',
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  return { email: `classendo-staging-qa-${kind}@example.com`, password };
}

export async function signInStagingTestAccount(page, kind, baseUrl) {
  const url = new URL(baseUrl);
  if (url.protocol !== 'https:' || !(url.hostname === 'staging.classendo.com' ||
    /^classendo-staging-[a-z0-9]+-classendo\.vercel\.app$/.test(url.hostname))) {
    throw new Error('A verified Classendo staging URL is required');
  }
  const { email, password } = stagingTestCredentials(kind);
  // Authenticate through the normal application UI. Do not enable traces or
  // screenshots during credential entry. Vercel protection must be authorised separately.
  await page.goto(new URL('/login', url).href);
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await page.waitForURL(u => u.hostname === url.hostname && u.pathname !== '/login');
}
