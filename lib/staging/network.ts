import http from "node:http";
import https from "node:https";
import net from "node:net";
import { stagingMailEnabled, stagingStripeEnabled } from "./config";

const allowedHosts = new Set(["abtlfkrxdxbhgkjgqxiu.supabase.co", "challenges.cloudflare.com"]);
const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
let installed = false;

/** Reject unknown destinations without logging URLs, headers or credentials. */
export function assertStagingDestination(host: string | undefined, port?: number | string): void {
  const normalized = (host ?? "localhost").replace(/^\[|\]$/g, "").toLowerCase();
  if (localHosts.has(normalized)) return;
  if (allowedHosts.has(normalized) && (port === undefined || Number(port) === 443)) return;
  throw new Error("Staging blocked an unapproved network destination");
}

function inspectRequestTarget(input: unknown, defaultPort: number): void {
  if (typeof input === "string" || input instanceof URL) {
    const url = new URL(input.toString());
    if (allowedHosts.has(url.hostname.toLowerCase()) && url.protocol !== "https:") throw new Error("Staging requires HTTPS for external integrations");
    assertStagingDestination(url.hostname, url.port || (url.protocol === "https:" ? 443 : 80));
    return;
  }
  if (input && typeof input === "object") {
    const opts = input as { hostname?: string; host?: string; port?: number | string; socketPath?: string };
    if (opts.socketPath) throw new Error("Staging blocked an unapproved network destination");
    const host = opts.hostname ?? opts.host ?? "localhost";
    if (allowedHosts.has(host.toLowerCase()) && defaultPort !== 443) throw new Error("Staging requires HTTPS for external integrations");
    assertStagingDestination(host, opts.port ?? defaultPort);
    return;
  }
  throw new Error("Staging blocked an unapproved network destination");
}

/** Installs defense in depth for common Node outbound APIs; external processes need separate egress controls. */
export function installStagingNetworkGuard(): void {
  if (installed) return;
  if (stagingStripeEnabled(process.env)) allowedHosts.add("api.stripe.com");
  if (stagingMailEnabled(process.env)) allowedHosts.add("api.resend.com");
  installed = true;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : input.toString();
    inspectRequestTarget(url, 443);
    return originalFetch(input, init);
  }) as typeof fetch;

  for (const [mod, port] of [[http, 80], [https, 443]] as const) {
    const originalRequest = mod.request;
    const originalGet = mod.get;
    mod.request = function (...args: Parameters<typeof originalRequest>) {
      inspectRequestTarget(args[0], port);
      if (args[1] && typeof args[1] === "object" && ("hostname" in args[1] || "host" in args[1])) inspectRequestTarget(args[1], port);
      return originalRequest.apply(mod, args);
    } as typeof mod.request;
    mod.get = function (...args: Parameters<typeof originalGet>) {
      inspectRequestTarget(args[0], port);
      if (args[1] && typeof args[1] === "object" && ("hostname" in args[1] || "host" in args[1])) inspectRequestTarget(args[1], port);
      return originalGet.apply(mod, args);
    } as typeof mod.get;
  }

  const originalConnect = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function (this: net.Socket, ...args: Parameters<typeof originalConnect>) {
    const raw = args[0] as unknown;
    const target = Array.isArray(raw) ? raw[0] : raw;
    if (typeof target === "number") {
      const host = typeof args[1] === "string" ? args[1] : "localhost";
      assertStagingDestination(host, target);
    } else if (target && typeof target === "object") {
      const opts = target as { host?: string; hostname?: string; port?: number | string; path?: string };
      if (opts.path) throw new Error("Staging blocked an unapproved network destination");
      assertStagingDestination(opts.hostname ?? opts.host, opts.port);
    } else {
      throw new Error("Staging blocked an unapproved network destination");
    }
    return originalConnect.apply(this, args);
  } as typeof originalConnect;
}
