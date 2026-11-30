import assert from "node:assert/strict";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import test from "node:test";
import { assertStagingDestination, installStagingNetworkGuard } from "./network";

test("allows only the staging host over HTTPS and local development", () => {
  assert.doesNotThrow(() => assertStagingDestination("abtlfkrxdxbhgkjgqxiu.supabase.co", 443));
  assert.doesNotThrow(() => assertStagingDestination("localhost", 3000));
  assert.throws(() => assertStagingDestination("abtlfkrxdxbhgkjgqxiu.supabase.co", 5432));
  assert.throws(() => assertStagingDestination("tsccyjrniiamnwgrtvpw.supabase.co", 443));
  assert.throws(() => assertStagingDestination("api.stripe.com", 443));
});

test("common Node network APIs reject production before connecting", async () => {
  installStagingNetworkGuard();
  assert.throws(() => https.request("https://tsccyjrniiamnwgrtvpw.supabase.co/"));
  assert.throws(() => https.request("https://abtlfkrxdxbhgkjgqxiu.supabase.co/", { hostname: "classendo.com" }));
  assert.throws(() => http.request("http://abtlfkrxdxbhgkjgqxiu.supabase.co:443/"));
  assert.throws(() => http.request({ hostname: "abtlfkrxdxbhgkjgqxiu.supabase.co", port: 443 }));
  assert.throws(() => net.connect({ host: "tsccyjrniiamnwgrtvpw.supabase.co", port: 443 }));
  assert.throws(() => http.request("http://classendo.com/"));
  assert.throws(() => new net.Socket().connect({ host: "tsccyjrniiamnwgrtvpw.supabase.co", port: 443 }));
  await assert.rejects(async () => fetch("https://tsccyjrniiamnwgrtvpw.supabase.co/"));
});
