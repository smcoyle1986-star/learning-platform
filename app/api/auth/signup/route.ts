import { recordLibraryRegistration } from "@/lib/free-resources/resource-catalogue/library-server";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { track } from "@vercel/analytics/server";
import { NextRequest, NextResponse } from "next/server";

import { sendClassendoVerificationEmail } from "@/lib/auth/email-verification";
import {
  claimAuthRateLimit,
  isValidEmail,
  normalizeEmail,
  requestIp,
} from "@/lib/auth/server-verification";
import { isValidUsername, normalizeUsername } from "@/lib/auth/username";
import { newSignupConversionId, SIGNUP_ATTEMPT_KEY } from "@/lib/auth/signup-conversion";
import { LEGAL_VERSION } from "@/lib/legal/constants";
import { GAME_NAMES, getGameTopic } from "@/lib/games/topics";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { linkAnalyticsAnonymousIdToAccount, linkAnalyticsSessionToAccount, observeAnalyticsSession, observedCountry, validAnalyticsSessionKey } from "@/lib/analytics/server";
import { TurnstileVerificationError, verifyTurnstileToken } from "@/lib/auth/turnstile";
import { attributeGuestExitSignup, clearGuestExitReceipt } from "@/lib/analytics/guest-exit-attribution";

export const runtime = "nodejs";

type SignupBody = {
  nextPath?: string;
  email?: unknown;
  password?: unknown;
  username?: unknown;
  countryRegion?: unknown;
  userType?: unknown;
  legalAccepted?: unknown;
  attribution?: unknown;
  freeGamesContext?: unknown;
  guestExitContext?: unknown;
  turnstileToken?: unknown;
  analyticsSessionKey?: unknown;
  analyticsAnonymousId?: unknown;
};

type FreeGamesSignupContext = { gameKey: string; topicId: string | null; sessionKey: string };

const SESSION_KEY = /^[a-z0-9-]{1,80}$/;

async function trackSignupEvent(event: "signup_succeeded" | "signup_failed", properties: Record<string, string | boolean>) {
  try {
    await track(event, properties);
  } catch (error) {
    console.error(`Could not record ${event}:`, error);
  }
}

function text(value: unknown, length: number) {
  return typeof value === "string" ? value.trim().slice(0, length) : "";
}

function attributionText(value: unknown) {
  return text(value, 80).replace(/[^a-z0-9 ._/-]/gi, "") || null;
}

function readFreeGamesSignupContext(value: unknown): FreeGamesSignupContext | null {
  if (typeof value !== "object" || value === null) return null;
  const input = value as Record<string, unknown>;
  const gameKey = text(input.gameKey, 80);
  const topicId = text(input.topicId, 80);
  const sessionKey = text(input.sessionKey, 80);
  if (!Object.hasOwn(GAME_NAMES, gameKey) || !SESSION_KEY.test(sessionKey)) return null;
  if (topicId && !getGameTopic(topicId)) return null;
  return { gameKey, topicId: topicId || null, sessionKey };
}

async function recordFreeGamesSignupCompletion({
  context,
  signupAttemptId,
  userId,
  attribution,
  request,
}: {
  context: FreeGamesSignupContext | null;
  signupAttemptId: string;
  userId: string;
  attribution: unknown;
  request: NextRequest;
}) {
  if (!context) return;
  const topic = getGameTopic(context.topicId);
  const values = typeof attribution === "object" && attribution !== null ? attribution as Record<string, unknown> : {};
  const countryCode = observedCountry(request);
  const userAgent = request.headers.get("user-agent") ?? "";
  const deviceType = /ipad|tablet|playbook|silk/i.test(userAgent) ? "tablet" : /mobile|iphone|ipod|android/i.test(userAgent) ? "mobile" : userAgent ? "desktop" : "unknown";
  const { error } = await getSupabaseAdmin().from("free_game_events").insert({
    event_type: "signup_completed",
    game_key: context.gameKey,
    topic_id: topic?.id ?? null,
    topic_label: topic?.title ?? null,
    topic_category: topic?.category ?? null,
    account_tier: "free_unconfirmed",
    user_id: userId,
    source: "free_games",
    action: "create_account",
    session_key: context.sessionKey,
    event_key: `v1:signup-completed:${signupAttemptId}`,
    utm_source: attributionText(values.utmSource),
    utm_medium: attributionText(values.utmMedium),
    utm_campaign: attributionText(values.utmCampaign),
    utm_content: attributionText(values.utmContent),
    utm_term: attributionText(values.utmTerm),
    referrer_host: attributionText(values.referrerHost),
    landing_path: attributionText(values.landingPath),
    country_code: countryCode,
    device_type: deviceType,
  });
  if (error && !/free_game_events|relation/i.test(error.message)) {
    console.error("Free Games signup analytics failed:", error);
  }
}

async function verifyTurnstile(token: string, request: NextRequest) {
  await verifyTurnstileToken({
    token,
    secret: process.env.TURNSTILE_SECRET_KEY?.trim(),
    remoteIp: requestIp(request),
    allowUnconfigured: process.env.NODE_ENV !== "production",
  });
}

export async function POST(request: NextRequest) {
  const fail = async (reason: string, status: number, error: string) => {
    await trackSignupEvent("signup_failed", { reason });
    return NextResponse.json({ error, reason }, { status });
  };
  try {
    const body = (await request.json()) as SignupBody;
    const email = normalizeEmail(body.email);
    const username = normalizeUsername(String(body.username ?? ""));
    const countryRegion = String(body.countryRegion ?? "").trim();
    const userType = String(body.userType ?? "");
    const password = String(body.password ?? "");
    const freeGamesContext = readFreeGamesSignupContext(body.freeGamesContext);
    if (!isValidEmail(email) || !isValidUsername(username) || !countryRegion || !["Teacher", "Online tutor", "Student", "Parent", "Other"].includes(userType) || password.length < 6 || body.legalAccepted !== true) {
      return await fail("validation", 400, "Please complete every required field.");
    }
    try {
      await verifyTurnstile(String(body.turnstileToken ?? ""), request);
    } catch (error) {
      if (error instanceof TurnstileVerificationError) return await fail("turnstile", error.status, error.message);
      throw error;
    }

    const rateAllowed = await claimAuthRateLimit({
      action: "signup",
      subjects: [`ip:${requestIp(request)}`, `email:${email}`],
      maxRequests: 5,
      windowSeconds: 60 * 60,
    });
    if (!rateAllowed) return await fail("rate_limited", 429, "Please wait before creating another account.");

    const domain = email.split("@")[1] ?? "";
    const { data: disposable } = await getSupabaseAdmin()
      .from("disposable_email_domains").select("domain").eq("domain", domain).maybeSingle();
    if (disposable) return await fail("disposable_domain", 400, "Please use a permanent email address. Temporary email providers are not supported.");

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) throw new Error("Signup is temporarily unavailable.");
    const auth = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const signupAttemptId = randomUUID();
    const { data, error } = await auth.auth.signUp({
      email,
      password,
      options: {
        ...(process.env.CLASSENDO_ENV === "staging" && {
          emailRedirectTo: "https://staging.classendo.com/auth/callback",
        }),
        data: {
          [SIGNUP_ATTEMPT_KEY]: signupAttemptId,
          username,
          country_region: countryRegion,
          user_type: userType,
          age_confirmed: true,
          terms_accepted_at: new Date().toISOString(),
          terms_version: LEGAL_VERSION,
          privacy_notice_version: LEGAL_VERSION,
          classendo_onboarding_started_at: new Date().toISOString(),
          signup_attribution: body.attribution ?? null,
        },
      },
    });
    if (error || !data.user) {
      const text = String(error?.message ?? "").toLowerCase();
      const existingAccount = /already registered|already exists|user already|email.*taken|duplicate/.test(text);
      return await fail(
        existingAccount ? "existing_account" : "auth_error",
        existingAccount ? 409 : 400,
        existingAccount ? "An account already exists with this email address. Please sign in instead." : "We could not create your account just now. Please try again.",
      );
    }
    const signupConversionId = newSignupConversionId(data.user, signupAttemptId);
    if (!signupConversionId) {
      return await fail("existing_account", 409, "An account already exists with this email address. Please sign in instead.");
    }
    await recordLibraryRegistration(request, data.user.id, body.nextPath);
    const observed = observedCountry(request);
    if (observed) {
      const { error: countryError } = await getSupabaseAdmin().from("analytics_account_countries").insert({
        user_id: data.user.id,
        signup_country_observed: observed,
        last_country_observed: observed,
        last_observed_at: new Date().toISOString(),
      });
      if (countryError) console.error("Could not record signup country observation:", countryError);
    }
    await trackSignupEvent("signup_succeeded", {
      email_confirmation_required: !data.session,
      destination: body.nextPath === "/upgrade" ? "upgrade" : "flashcards",
    });
    // The auth.users trigger creates the authoritative account lifecycle
    // record. Only link a browser session that was available after consent.
    if (validAnalyticsSessionKey(body.analyticsSessionKey)) {
      try {
        await linkAnalyticsAnonymousIdToAccount({ userId: data.user.id, anonymousId: body.analyticsAnonymousId, reason: "signup" });
        await linkAnalyticsSessionToAccount({ userId: data.user.id, sessionKey: body.analyticsSessionKey, anonymousId: body.analyticsAnonymousId, reason: "signup" });
        await observeAnalyticsSession({ sessionKey: body.analyticsSessionKey, userId: data.user.id, country: observed });
      } catch (analyticsError) {
        console.error("Could not link signup analytics session:", analyticsError);
      }
    }
    let guestExitAttributed = false;
    try {
      if (body.guestExitContext === true) guestExitAttributed = await attributeGuestExitSignup(request, data.user.id, data.user.created_at, body.analyticsSessionKey, body.analyticsAnonymousId);
    } catch (analyticsError) {
      console.error("Guest exit signup attribution failed:", analyticsError);
    }
    {
      try {
        const { error: conversionReceiptError } = await getSupabaseAdmin()
          .from("classendo_email_verifications")
          .upsert({
            user_id: data.user.id,
            normalized_email: email,
            signup_conversion_id: signupConversionId,
          }, { onConflict: "user_id" });
        if (conversionReceiptError) {
          console.error("Could not prepare Google Ads signup conversion receipt:", conversionReceiptError);
        }
      } catch (conversionReceiptError) {
        // Conversion measurement must never prevent a teacher from completing signup.
        console.error("Could not prepare Google Ads signup conversion receipt:", conversionReceiptError);
      }
      try {
        await recordFreeGamesSignupCompletion({
          context: freeGamesContext,
          signupAttemptId,
          userId: data.user.id,
          attribution: body.attribution,
          request,
        });
      } catch (analyticsError) {
        console.error("Free Games signup analytics failed:", analyticsError);
      }
    }
    let verificationEmailSent = true;
    try {
      await sendClassendoVerificationEmail({ userId: data.user.id, email, request, action: "signup", nextPath: body.nextPath });
    } catch (mailError) {
      console.error("Verification email could not be sent after signup:", mailError);
      verificationEmailSent = false;
    }

    if (!data.session) {
      const fallbackResponse = NextResponse.json({ requiresLegacyConfirmation: true, signupConversionId, verificationEmailSent }, { status: 202 });
      if (guestExitAttributed) clearGuestExitReceipt(fallbackResponse);
      return fallbackResponse;
    }

    const response = NextResponse.json({
      signupConversionId,
      session: {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
      },
      verificationEmailSent,
    });
    if (guestExitAttributed) clearGuestExitReceipt(response);
    return response;
  } catch (error: unknown) {
    console.error("Signup failed:", error);
    if (error instanceof TurnstileVerificationError) return await fail("turnstile", error.status, error.message);
    return await fail("auth_error", 500, "We could not create your account just now. Please try again.");
  }
}
