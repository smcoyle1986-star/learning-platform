import "server-only";

import { randomUUID, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { privateSubjectHash } from "@/lib/auth/server-verification";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { getResource } from "./index";
import { resourceBrowserCookie } from "./library-feature";
import { resourceLibraryEnabledOnServer } from "./library-feature-server";

const acquisitionCookie = "classendo-resource-journey";
const acquisitionSeconds = 7 * 24 * 60 * 60;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function downloadableResource(id: string) {
  const resource = getResource(id);
  return resource?.collection !== "lesson-packs" ? resource : undefined;
}

export function downloadBrowserId(request: NextRequest) {
  const cookie = request.cookies.get(resourceBrowserCookie)?.value;
  const fallback = request.headers.get("x-resource-browser") ?? "";
  if (cookie && uuidPattern.test(cookie)) return cookie.toLowerCase();
  return uuidPattern.test(fallback) ? fallback.toLowerCase() : randomUUID();
}

export function browserGuestHash(id: string) {
  return privateSubjectHash(`resource-browser:${id}`);
}

export function setDownloadBrowser(response: NextResponse, id: string) {
  response.cookies.set(resourceBrowserCookie, id, {
    path: "/", sameSite: "lax", secure: true, maxAge: 2 * 24 * 60 * 60,
  });
}

export function setResourceJourney(response: NextResponse, purpose: "signup" | "upgrade", resource: string) {
  const expiry = Math.floor(Date.now() / 1000) + acquisitionSeconds;
  const value = `${purpose}.${expiry}.${resource}`;
  const signature = privateSubjectHash(`resource-journey:${value}`);
  response.cookies.set(acquisitionCookie, `${value}.${signature}`, {
    path: "/", sameSite: "lax", httpOnly: true, secure: true, maxAge: acquisitionSeconds,
  });
}

function attributedResource(request: NextRequest, purpose: "signup" | "upgrade") {
  const [action, expiry, id, signature, extra] = (request.cookies.get(acquisitionCookie)?.value ?? "").split(".");
  if (extra || action !== purpose || !/^\d{10}$/.test(expiry) || Number(expiry) < Date.now() / 1000 ||
    !signature || !/^[a-f0-9]{64}$/.test(signature)) return undefined;
  const expected = privateSubjectHash(`resource-journey:${action}.${expiry}.${id}`);
  if (!timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(signature, "hex"))) return undefined;
  return (purpose === "signup" ? getResource(id) : downloadableResource(id))?.id;
}

type EventType = "registration" | "premium_checkout_started" | "premium_checkout_completed";
export type Acquisition = "platform" | "free_resources";

async function recordConversion(event: EventType, userId: string, key: string, source: Acquisition, resourceId?: string) {
  if (!resourceLibraryEnabledOnServer()) return;
  try {
    const { error } = await getSupabaseAdmin().from("resource_library_events").upsert({
      event_type: event, acquisition: source, event_key: `${event}:${key}`,
      user_id: userId, resource_id: resourceId ?? null,
    }, { onConflict: "event_key", ignoreDuplicates: true });
    if (error) throw error;
  } catch {
    // Optional attribution cannot interrupt signup or checkout.
    console.error("Could not record resource library conversion", event);
  }
}

export async function recordLibraryRegistration(request: NextRequest, userId: string, nextPath?: unknown) {
  if (!resourceLibraryEnabledOnServer()) return;
  let resourceId: string | undefined;
  try {
    const candidate = attributedResource(request, "signup");
    if (candidate && typeof nextPath === "string" && nextPath.split("?")[0] === getResource(candidate)?.path) {
      resourceId = candidate;
    }
  }
  catch { console.error("Could not read resource signup attribution"); }
  await recordConversion("registration", userId, userId, resourceId ? "free_resources" : "platform", resourceId);
}

export async function resourceCheckoutAttribution(request: NextRequest, userId: string) {
  if (!resourceLibraryEnabledOnServer()) return null;
  try {
    const clicked = attributedResource(request, "upgrade");
    if (clicked) return { acquisition: "free_resources" as const, resourceId: clicked };
    const { data, error } = await getSupabaseAdmin().from("resource_library_events")
      .select("acquisition, resource_id").eq("user_id", userId).eq("event_type", "registration").maybeSingle();
    if (error) throw error;
    if (data?.acquisition === "free_resources") {
      return { acquisition: "free_resources" as const, resourceId: data.resource_id ?? undefined };
    }
  } catch { console.error("Could not read resource checkout attribution"); }
  return { acquisition: "platform" as const, resourceId: undefined };
}

export async function recordLibraryCheckout(event: "premium_checkout_started" | "premium_checkout_completed",
  userId: string, sessionId: string, metadata: Record<string, string> | null | undefined) {
  const acquisition = metadata?.classendo_acquisition;
  if (acquisition !== "platform" && acquisition !== "free_resources") return;
  await recordConversion(event, userId, sessionId, acquisition,
    acquisition === "free_resources" ? downloadableResource(metadata?.classendo_resource ?? "")?.id : undefined);
}
