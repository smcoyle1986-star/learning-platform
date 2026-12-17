import assert from "node:assert/strict";
import test from "node:test";

import { resourceLibraryEnabled } from "./library-feature";
import { resourceLibraryEnabledOnServer } from "./library-feature-server";

const staging = {
  VERCEL_ENV: "preview",
  CLASSENDO_ENV: "staging",
  NEXT_PUBLIC_CLASSENDO_ENV: "staging",
  NEXT_PUBLIC_SUPABASE_URL: "https://abtlfkrxdxbhgkjgqxiu.supabase.co/",
};
const production = {
  VERCEL_ENV: "production",
  NEXT_PUBLIC_CLASSENDO_ENV: "production",
  NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED: "true",
  RESOURCE_LIBRARY_ENABLED: "true",
  NEXT_PUBLIC_SUPABASE_URL: "https://tsccyjrniiamnwgrtvpw.supabase.co",
};

test("keeps the isolated staging library enabled for its staging project", () => {
  assert.equal(resourceLibraryEnabled(staging), true);
  assert.equal(resourceLibraryEnabledOnServer(staging), true);
});

test("keeps production disabled unless both explicit flags and the production project match", () => {
  const disabled = { ...production, NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED: undefined, RESOURCE_LIBRARY_ENABLED: undefined };
  assert.equal(resourceLibraryEnabled(disabled), false);
  assert.equal(resourceLibraryEnabledOnServer(disabled), false);
  assert.equal(resourceLibraryEnabled(production), true);
  assert.equal(resourceLibraryEnabledOnServer(production), true);
});

test("does not enable production data on a staging or Preview deployment", () => {
  assert.equal(resourceLibraryEnabledOnServer({
    ...production,
    VERCEL_ENV: "preview",
    CLASSENDO_ENV: "staging",
  }), false);
  assert.equal(resourceLibraryEnabledOnServer({
    ...production,
    VERCEL_ENV: "production",
    NEXT_PUBLIC_SUPABASE_URL: "https://abtlfkrxdxbhgkjgqxiu.supabase.co",
  }), false);
});

test("fails closed if a production deployment points at staging or omits its server flag", () => {
  assert.equal(resourceLibraryEnabledOnServer({
    ...production,
    NEXT_PUBLIC_SUPABASE_URL: "https://abtlfkrxdxbhgkjgqxiu.supabase.co",
  }), false);
  assert.equal(resourceLibraryEnabledOnServer({
    ...production,
    RESOURCE_LIBRARY_ENABLED: undefined,
  }), false);
});
