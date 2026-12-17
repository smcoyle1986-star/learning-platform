/** Staging-only configuration checks. These do not replace network egress controls. */
export const STAGING_SUPABASE_ORIGIN = "https://abtlfkrxdxbhgkjgqxiu.supabase.co";
const STAGING_REF = "abtlfkrxdxbhgkjgqxiu";
const blockedPrefixes = ["STRIPE_", "NEXT_PUBLIC_STRIPE_", "OPENAI_", "REPLICATE_", "RESEND_", "GOOGLE_ADS_", "NEXT_PUBLIC_GOOGLE_ADS_"];

type Env = Record<string, string | undefined>;

const stripeSandboxSettings = {
  STRIPE_SANDBOX_SECRET_KEY: /^(?:sk|rk)_test_[a-zA-Z0-9]+$/,
  STRIPE_SANDBOX_WEBHOOK_SECRET: /^whsec_[a-zA-Z0-9]+$/,
  STRIPE_PRICE_PREMIUM_MONTHLY: /^price_[a-zA-Z0-9]+$/,
  STRIPE_PRICE_PREMIUM_YEARLY: /^price_[a-zA-Z0-9]+$/,
} as const;
const stagingMailSettings = {
  RESEND_API_KEY: /^re_[a-zA-Z0-9_]+$/,
  RESEND_FROM_EMAIL: /^(?:onboarding@resend\.dev|[^<>\r\n]+ <onboarding@resend\.dev>)$/i,
} as const;

function integrationEnabled(env: Env, settings: Record<string, RegExp>) {
  const entries = Object.entries(settings);
  if (!entries.some(([name]) => env[name]?.trim())) return false;
  for (const [name, valuePattern] of entries) {
    if (!valuePattern.test(env[name]?.trim() ?? "")) throw new Error(`Invalid staging integration setting: ${name}`);
  }
  return true;
}

export const stagingStripeEnabled = (env: Env) => integrationEnabled(env, stripeSandboxSettings);
export function stagingMailEnabled(env: Env) {
  const configured = integrationEnabled(env, stagingMailSettings);
  const recipient = env.STAGING_VERIFICATION_EMAIL_RECIPIENT?.trim();
  if (!recipient) return false;
  if (!configured || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    throw new Error("Invalid staging verification email setup");
  }
  return true;
}

function requireStagingJwt(name: string, value: string | undefined, role: string) {
  if (!value) throw new Error(`Staging requires ${name}`);
  const parts = value.split(".");
  if (parts.length !== 3) throw new Error(`Staging requires a project-identifiable JWT for ${name}`);
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { ref?: unknown; role?: unknown };
    if (payload.ref !== STAGING_REF || payload.role !== role) throw new Error("wrong project or role");
  } catch {
    throw new Error(`Staging ${name} does not identify the expected project and role`);
  }
}

/** Throws without printing configuration values. */
export function assertStagingConfig(env: Env): void {
  if (env.CLASSENDO_ENV !== "staging" || env.NEXT_PUBLIC_CLASSENDO_ENV !== "staging") {
    throw new Error("Both staging environment markers are required");
  }
  let url: URL;
  try { url = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? ""); }
  catch { throw new Error("Staging Supabase URL is missing or invalid"); }
  if (url.origin !== STAGING_SUPABASE_ORIGIN || url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
    throw new Error("Staging must use the approved Supabase project URL");
  }
  requireStagingJwt("NEXT_PUBLIC_SUPABASE_ANON_KEY", env.NEXT_PUBLIC_SUPABASE_ANON_KEY, "anon");
  requireStagingJwt("SUPABASE_SERVICE_ROLE_KEY", env.SUPABASE_SERVICE_ROLE_KEY, "service_role");
  if (!/^464582480889-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "")) {
    throw new Error("Staging requires a Google client from the approved test project");
  }
  if ((env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && env.NEXT_PUBLIC_TURNSTILE_SITE_KEY !== "1x00000000000000000000AA") || (env.TURNSTILE_SECRET_KEY && env.TURNSTILE_SECRET_KEY !== "1x0000000000000000000000000000000AA")) {
    throw new Error("Staging permits only Cloudflare Turnstile test keys");
  }
  for (const key of ["NODE_EXTRA_CA_CERTS", "NODE_TLS_REJECT_UNAUTHORIZED", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy"]) {
    if (env[key]?.trim()) throw new Error(`Staging forbids network override: ${key}`);
  }
  const stripeEnabled = stagingStripeEnabled(env);
  stagingMailEnabled(env);
  const mailConfigured = integrationEnabled(env, stagingMailSettings);
  for (const [key, value] of Object.entries(env)) {
    if (stripeEnabled && Object.hasOwn(stripeSandboxSettings, key)) continue;
    if (mailConfigured && Object.hasOwn(stagingMailSettings, key)) continue;
    if (value?.trim() && blockedPrefixes.some((prefix) => key.startsWith(prefix))) {
      throw new Error(`Staging integration must remain disabled: ${key}`);
    }
  }
  if (!env.NEXT_PUBLIC_APP_URL?.trim() && !env.NEXT_PUBLIC_SITE_URL?.trim()) {
    throw new Error("Staging requires an explicit public application URL");
  }
  for (const key of ["NEXT_PUBLIC_APP_URL", "NEXT_PUBLIC_SITE_URL", "APP_URL", "SITE_URL"]) {
    const value = env[key]?.trim();
    if (!value) continue;
    let origin: string;
    try { origin = new URL(value).origin; } catch { throw new Error(`Invalid staging URL: ${key}`); }
    if (origin !== "https://staging.classendo.com" && origin !== "http://localhost:3000" && origin !== "http://127.0.0.1:3000") {
      throw new Error(`Unapproved staging origin: ${key}`);
    }
  }
}

/** Detect an intended staging build and reject missing or mismatched markers. */
export function checkStagingWhenSelected(env: Env): boolean {
  const selected = env.CLASSENDO_ENV === "staging" || env.NEXT_PUBLIC_CLASSENDO_ENV === "staging"
    || env.NEXT_PUBLIC_SUPABASE_URL?.includes(STAGING_REF)
    || env.VERCEL_PROJECT_PRODUCTION_URL === "staging.classendo.com"
    || /^classendo-staging(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(env.VERCEL_PROJECT_PRODUCTION_URL ?? "");
  if (selected) assertStagingConfig(env);
  return Boolean(selected);
}
