import assert from "node:assert/strict";
import test from "node:test";
import { assertStagingConfig, checkStagingWhenSelected, STAGING_SUPABASE_ORIGIN } from "./config";

const jwt = (ref: string, role: string) => `e30.${Buffer.from(JSON.stringify({ ref, role })).toString("base64url")}.test`;
const safe = () => ({ CLASSENDO_ENV: "staging", NEXT_PUBLIC_CLASSENDO_ENV: "staging", NEXT_PUBLIC_SUPABASE_URL: STAGING_SUPABASE_ORIGIN, NEXT_PUBLIC_SUPABASE_ANON_KEY: jwt("abtlfkrxdxbhgkjgqxiu", "anon"), SUPABASE_SERVICE_ROLE_KEY: jwt("abtlfkrxdxbhgkjgqxiu", "service_role"), NEXT_PUBLIC_GOOGLE_CLIENT_ID: "464582480889-synthetic.apps.googleusercontent.com", NEXT_PUBLIC_APP_URL: "http://localhost:3000" });

test("accepts only explicitly marked staging configuration", () => { assert.doesNotThrow(() => assertStagingConfig(safe())); });
test("rejects a production URL and missing marker", () => {
  assert.throws(() => assertStagingConfig({ ...safe(), NEXT_PUBLIC_SUPABASE_URL: "https://tsccyjrniiamnwgrtvpw.supabase.co" }));
  assert.throws(() => checkStagingWhenSelected({ ...safe(), CLASSENDO_ENV: undefined }));
});
test("rejects production-project JWTs and opaque keys", () => {
  assert.throws(() => assertStagingConfig({ ...safe(), SUPABASE_SERVICE_ROLE_KEY: jwt("tsccyjrniiamnwgrtvpw", "service_role") }));
  assert.throws(() => assertStagingConfig({ ...safe(), NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_test" }));
});
test("rejects live or test integration credentials until separately configured", () => {
  for (const key of ["STRIPE_SECRET_KEY", "OPENAI_API_KEY", "REPLICATE_API_TOKEN", "RESEND_API_KEY", "NEXT_PUBLIC_GOOGLE_ADS_ID"]) assert.throws(() => assertStagingConfig({ ...safe(), [key]: "not-a-real-key" }));
});
test("rejects TLS and proxy overrides", () => {
  for (const key of ["NODE_TLS_REJECT_UNAUTHORIZED", "NODE_EXTRA_CA_CERTS", "HTTPS_PROXY"]) assert.throws(() => assertStagingConfig({ ...safe(), [key]: "not-a-real-value" }));
});
test("rejects production app origin without exposing the value", () => {
  assert.throws(() => assertStagingConfig({ ...safe(), NEXT_PUBLIC_APP_URL: "https://classendo.com" }), /Unapproved staging origin/);
});
test("leaves non-staging configuration untouched", () => { assert.equal(checkStagingWhenSelected({}), false); });

test("rejects non-staging Google clients and missing staging markers for the Vercel alias", () => {
  assert.throws(() => assertStagingConfig({ ...safe(), NEXT_PUBLIC_GOOGLE_CLIENT_ID: "123456-production.apps.googleusercontent.com" }));
  assert.throws(() => checkStagingWhenSelected({ VERCEL_PROJECT_PRODUCTION_URL: "classendo-staging.vercel.app" }));
});

test("accepts only Cloudflare test Turnstile credentials", () => {
  assert.doesNotThrow(() => assertStagingConfig({ ...safe(), NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA", TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA" }));
  assert.throws(() => assertStagingConfig({ ...safe(), TURNSTILE_SECRET_KEY: "non-test-key" }));
});

test("rejects a missing public URL rather than falling back to production", () => {
  assert.throws(() => assertStagingConfig({ ...safe(), NEXT_PUBLIC_APP_URL: undefined }));
});
