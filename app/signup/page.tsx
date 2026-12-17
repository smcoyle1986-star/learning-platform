"use client";
import { resourceLibraryEnabled } from "@/lib/free-resources/resource-catalogue/library-feature";


import Link from "next/link";
import GameSignupContext from "@/components/games/GameSignupContext";
import Script from "next/script";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import {
  buildUsernameAlternatives,
  isValidUsername,
  normalizeUsername,
  suggestUsernameFromEmail,
} from "@/lib/auth/username";
import { readSignupAttribution } from "@/lib/analytics/attribution";
import { trackConversion } from "@/lib/analytics/vercel";
import { savePendingEmailConfirmation } from "@/lib/auth/pending-confirmation";
import { GAME_NAMES, getGameTopic, type GameTopic } from "@/lib/games/topics";
import { getAnalyticsAnonymousId, getAnalyticsSessionKey, trackAuthenticatedAnalyticsSession } from "@/lib/analytics/client";
import { trackFreeGameEvent } from "@/lib/games/free-analytics";
import { hasAnalyticsConsent } from "@/lib/privacy/consent";
import GoogleOAuthButton from "@/components/auth/GoogleOAuthButton";
import { getCountryRegionOptions } from "@/lib/auth/countries";

type UsernameState = "idle" | "checking" | "available" | "taken" | "invalid" | "error";
type TurnstileState = "loading" | "ready" | "verified" | "expired" | "error";

type TurnstileApi = {
  render: (container: HTMLElement, options: {
    sitekey: string;
    callback: (token: string) => void;
    "expired-callback": () => void;
    "error-callback": () => void;
  }) => string;
  reset: (widgetId?: string) => void;
};

declare global {
  interface Window { turnstile?: TurnstileApi }
}

function safeNextPath(value: string | null) {
  return value?.startsWith("/") && !value.startsWith("//") ? value : null;
}

type FreeGamesSignupContext = { gameKey: string; topic: GameTopic | null };

function readFreeGamesSignupContext(params: URLSearchParams): FreeGamesSignupContext | null {
  if (params.get("from") !== "free-games") return null;
  const gameKey = params.get("game") ?? "";
  if (!Object.hasOwn(GAME_NAMES, gameKey)) return null;
  return { gameKey, topic: getGameTopic(params.get("topic")) ?? null };
}

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [countryRegion, setCountryRegion] = useState("");
  const [userType, setUserType] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [usernameState, setUsernameState] = useState<UsernameState>("idle");
  const [usernameHint, setUsernameHint] = useState("");
  const [usernameOptions, setUsernameOptions] = useState<string[]>([]);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileState, setTurnstileState] = useState<TurnstileState>("loading");
  const turnstileContainer = useRef<HTMLDivElement>(null);
  const turnstileWidgetId = useRef<string | null>(null);
  const [freeGamesSignupContext, setFreeGamesSignupContext] = useState<FreeGamesSignupContext | null>(null);
  const signupInteractionTracked = useRef(false);
  const guestExitArrival = useRef<Promise<unknown> | null>(null);
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  const emailSuggestion = useMemo(() => suggestUsernameFromEmail(email), [email]);
  const countryOptions = useMemo(() => getCountryRegionOptions(), []);

  useEffect(() => {
    if (usernameTouched) return;
    setUsername(emailSuggestion);
  }, [emailSuggestion, usernameTouched]);

  useEffect(() => {
    const clean = normalizeUsername(username);
    if (!clean) {
      setUsernameState("idle");
      setUsernameHint("");
      setUsernameOptions([]);
      return;
    }

    if (!isValidUsername(clean)) {
      setUsernameState("invalid");
      setUsernameHint("Use 3–24 characters with lowercase letters, numbers, underscores, or hyphens.");
      setUsernameOptions([]);
      return;
    }

    let cancelled = false;
    setUsernameState("checking");
    setUsernameHint("Checking availability...");

    const timeout = window.setTimeout(async () => {
      const { data, error } = await supabase
        .from("public_profiles")
        .select("id")
        .eq("username", clean)
        .maybeSingle();

      if (cancelled) return;

      if (error && !String(error.message || "").toLowerCase().includes("column")) {
        setUsernameState("error");
        setUsernameHint("We could not check that username right now. You can still try submitting it.");
        setUsernameOptions([]);
        return;
      }

      if (data) {
        const alternatives = buildUsernameAlternatives(clean);
        setUsernameState("taken");
        setUsernameHint("That username is already taken.");
        setUsernameOptions(alternatives);
        return;
      }

      setUsernameState("available");
      setUsernameHint("Username available.");
      setUsernameOptions([]);
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [username]);

  const initializeTurnstile = () => {
    if (!turnstileSiteKey || !turnstileContainer.current || !window.turnstile || turnstileWidgetId.current) return;
    try {
      setTurnstileState("ready");
      turnstileWidgetId.current = window.turnstile.render(turnstileContainer.current, {
        sitekey: turnstileSiteKey,
        callback: (token) => {
          setTurnstileToken(token);
          setTurnstileState("verified");
          setMessage("");
        },
        "expired-callback": () => {
          setTurnstileToken("");
          setTurnstileState("expired");
          setMessage("The security check expired. Please retry it before creating your account.");
        },
        "error-callback": () => {
          setTurnstileToken("");
          setTurnstileState("error");
          setMessage("The security check could not load. Please retry it before creating your account.");
        },
      });
    } catch {
      setTurnstileToken("");
      setTurnstileState("error");
      setMessage("The security check could not load. Please retry it before creating your account.");
    }
  };

  const retryTurnstile = () => {
    setTurnstileToken("");
    if (!window.turnstile || !turnstileWidgetId.current) {
      setTurnstileState("error");
      setMessage("The security check is unavailable. Please refresh the page and try again.");
      return;
    }
    setTurnstileState("ready");
    setMessage("");
    window.turnstile.reset(turnstileWidgetId.current);
  };

  useEffect(() => {
    if (!turnstileSiteKey || turnstileState === "verified" || turnstileState === "error" || turnstileState === "expired") return;
    const timeout = window.setTimeout(() => {
      setTurnstileToken("");
      setTurnstileState("error");
      setMessage("The security check is taking too long to load. Please retry it or refresh the page.");
    }, 30_000);
    return () => window.clearTimeout(timeout);
  }, [turnstileSiteKey, turnstileState]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setFreeGamesSignupContext(readFreeGamesSignupContext(params));
    guestExitArrival.current = fetch("/api/analytics/guest-signup-arrival", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromModal: params.get("from") === "guest-exit" && hasAnalyticsConsent() }),
    }).catch(() => null);
  }, []);

  const applySuggestion = (value: string) => {
    setUsernameTouched(true);
    setUsername(value);
  };

  const beginGoogleSignup = async () => {
    setMessage("");
    if (new URLSearchParams(window.location.search).get("from") === "guest-exit" && !guestExitArrival.current) {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
    await guestExitArrival.current;
    try {
      try {
        sessionStorage.setItem("classendo-google-onboarding-draft", JSON.stringify({
          attribution: readSignupAttribution(),
          freeGamesContext: freeGamesSignupContext && hasAnalyticsConsent() ? { gameKey: freeGamesSignupContext.gameKey, topicId: freeGamesSignupContext.topic?.id ?? null, sessionKey: getAnalyticsSessionKey() } : null,
        }));
      } catch { /* Attribution is optional if browser storage is unavailable. */ }
      trackConversion("signup_submitted", { auth_method: "google", destination: "flashcards" });
      return true;
    } catch {
      // Analytics or storage failures must not prevent Google sign-in.
      return true;
    }
  };

  const trackSignupInteraction = () => {
    if (!freeGamesSignupContext || signupInteractionTracked.current || !hasAnalyticsConsent()) return;
    signupInteractionTracked.current = true;
    void trackFreeGameEvent({ eventType: "signup_started", gameKey: freeGamesSignupContext.gameKey,
      topicId: freeGamesSignupContext.topic?.id, topicLabel: freeGamesSignupContext.topic?.title,
      topicCategory: freeGamesSignupContext.topic?.category, source: "free_games", action: "create_account" });
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    trackSignupInteraction();
    setMessage("");

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = normalizeUsername(username);
    const cleanCountry = countryRegion.trim();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setMessage("Please enter a valid email address.");
      return;
    }

    if (!cleanCountry) {
      setMessage("Please enter your country or region.");
      return;
    }

    if (!["Teacher", "Online tutor", "Student", "Parent", "Other"].includes(userType)) {
      setMessage("Please select the option that describes you.");
      return;
    }

    if (!legalAccepted) {
      setMessage("Please confirm that you are at least 18 and accept the Terms of Service and Refund Policy.");
      return;
    }

    if (!cleanUsername || !isValidUsername(cleanUsername)) {
      setMessage("Username must be 3–24 characters and use only lowercase letters, numbers, underscores, or hyphens.");
      return;
    }

    if (usernameState === "taken") {
      const alternatives = usernameOptions.length ? usernameOptions : buildUsernameAlternatives(cleanUsername);
      setMessage(`That username is taken. Try ${alternatives.slice(0, 3).join(", ")}.`);
      return;
    }

    if (!turnstileToken || turnstileState !== "verified") {
      setMessage("Please complete the security check before creating your account.");
      return;
    }

    setSubmitting(true);
    try {
      await guestExitArrival.current;
      const requestedNext = safeNextPath(new URLSearchParams(window.location.search).get("next"));
      const welcomeDestination = requestedNext ?? "/flashcards?onboarding=1";
      const signupAttribution = readSignupAttribution();
      const freeGamesContext = freeGamesSignupContext && hasAnalyticsConsent()
        ? {
            gameKey: freeGamesSignupContext.gameKey,
            topicId: freeGamesSignupContext.topic?.id,
            sessionKey: getAnalyticsSessionKey(),
          }
        : null;
      trackConversion("signup_submitted", {
        destination: requestedNext === "/upgrade" ? "upgrade" : "flashcards",
      });
      const signupResponse = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          password,
          username: cleanUsername,
          countryRegion: cleanCountry,
          userType,
          legalAccepted,
          attribution: signupAttribution,
          freeGamesContext,
          guestExitContext: new URLSearchParams(window.location.search).get("from") === "guest-exit" && hasAnalyticsConsent(),
          analyticsSessionKey: hasAnalyticsConsent() ? getAnalyticsSessionKey() : null,
          analyticsAnonymousId: hasAnalyticsConsent() ? getAnalyticsAnonymousId() : null,
          turnstileToken,
          nextPath: requestedNext,
        }),
      });
      const payload = await signupResponse.json().catch(() => null) as {
        error?: string; reason?: string; requiresLegacyConfirmation?: boolean; verificationEmailSent?: boolean;
        session?: { accessToken?: string; refreshToken?: string };
      } | null;
      if (!signupResponse.ok) {
        setMessage(String(payload?.error ?? "We could not create your account just now."));
        if (payload?.reason === "turnstile") {
          setTurnstileToken("");
          setTurnstileState("expired");
          window.turnstile?.reset(turnstileWidgetId.current ?? undefined);
        }
        return;
      }
      if (payload?.requiresLegacyConfirmation || !payload?.session?.accessToken || !payload.session.refreshToken) {
        // Safe transitional fallback while Supabase Confirm Email remains on.
        // It can be removed only after the production setting is disabled.
        savePendingEmailConfirmation({ email: cleanEmail, nextPath: welcomeDestination, sentAt: Date.now() });
        router.replace("/check-email");
        return;
      }
      const { error } = await supabase.auth.setSession({ access_token: payload.session.accessToken, refresh_token: payload.session.refreshToken });
      if (error) { setMessage("Your account was created, but we could not start your session. Please sign in."); return; }
      await trackAuthenticatedAnalyticsSession("signup");
      if (!payload.verificationEmailSent) {
        sessionStorage.setItem("classendo-verification-email-pending", "1");
      }
      router.replace(welcomeDestination);
    } catch {
      trackConversion("signup_failed", { reason: "network_error" });
      setMessage("We could not reach signup protection or the account service. Please retry the security check and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f7f6f2] text-[#2f3a2f]">
      <GameSignupContext />
      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-14 lg:py-16">
        <aside className="order-2 rounded-[2rem] border border-[#dbe7d2] bg-[#edf4e9] p-6 shadow-[0_18px_40px_rgba(54,64,46,0.08)] sm:p-8 lg:order-1 lg:sticky lg:top-8">
          <div className="rounded-2xl border border-[#c9ddbd] bg-white/90 p-4 text-sm leading-6 text-[#536152]">
            <p className="font-semibold text-[#3f5138]">Your first 14 days include Premium access.</p>
            <p className="mt-1">No payment details are required. After the welcome period, your account automatically moves to Basic unless you choose Premium.</p>
          </div>
          <div className="inline-flex items-center rounded-full border border-[#cbdcc0] bg-white/80 px-4 py-2 text-sm font-semibold text-[#58734b] shadow-sm">
            Made for teachers
          </div>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">
            Create your free teacher account
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-[#536152]">
            Keep the vocabulary and activities you prepare, so each lesson takes less time to build next time.
          </p>

          <ul className="mt-8 space-y-4" aria-label="What your Classendo account includes">
            {[
              ["Build and reuse lessons", "Use games, worksheets, printables and lesson plans from the same cards."],
              ["Save your lessons", "Organise and reuse your work in My Page whenever you are ready to teach."],
              resourceLibraryEnabled()
                ? ["Keep useful resources handy", "Download free resources without a daily limit, save favourites and find past downloads in My Resources."]
                : ["More time for teaching", "Premium keeps your full lesson-building workflow ready for every class."],
            ].map(([title, description]) => (
              <li key={title} className="flex gap-4 rounded-2xl border border-white/80 bg-white/75 p-4">
                <span className="mt-1 h-3 w-3 shrink-0 rounded-full bg-[#7fa66d]" />
                <div><h2 className="font-semibold">{title}</h2><p className="mt-1 text-sm leading-6 text-[#5c665c]">{description}</p></div>
              </li>
            ))}
          </ul>
        </aside>

        <div className="order-1 lg:order-2">
          <div className="mx-auto max-w-2xl rounded-[2rem] border border-[#e2e6da] bg-white p-6 shadow-[0_18px_40px_rgba(54,64,46,0.10)] sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#6d8160]">Start free</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#2f3a2f] sm:text-4xl">
              Set up your Classendo account
            </h2>
            <p className="mt-3 text-base leading-7 text-[#5c665c]">
              Start teaching straight away. Email signups activate the 14-day Premium welcome trial after verification. Google signups activate it after profile setup.
            </p>

            <form onSubmit={handleSignup} onFocusCapture={trackSignupInteraction} className="mt-8 space-y-5">
              <GoogleOAuthButton nextPath={safeNextPath(new URLSearchParams(typeof window === "undefined" ? "" : window.location.search).get("next")) ?? "/flashcards?onboarding=1"} guestExitContext={new URLSearchParams(typeof window === "undefined" ? "" : window.location.search).get("from") === "guest-exit"} onStart={beginGoogleSignup} />
              <div className="flex items-center gap-3 text-center text-xs font-semibold uppercase tracking-[0.14em] text-[#8b9488]"><span className="h-px min-w-0 flex-1 bg-[#e8ece4]" />or sign up with email<span className="h-px min-w-0 flex-1 bg-[#e8ece4]" /></div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-[#2f3a2f]" htmlFor="signup-email">
                  Email address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  placeholder="teacher@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="w-full rounded-2xl border border-[#dfe5d7] bg-[#fbfbf8] px-4 py-3 text-[#2f3a2f] outline-none transition focus:border-[#98b37d] focus:bg-white focus:shadow-[0_0_0_5px_rgba(134,169,106,0.12)]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#2f3a2f]" htmlFor="signup-username">
                  Username
                </label>
                <input
                  id="signup-username"
                  type="text"
                  placeholder="classroom_teacher"
                  value={username}
                  onChange={(e) => {
                    setUsernameTouched(true);
                    setUsername(normalizeUsername(e.target.value));
                  }}
                  onBlur={() => setUsernameTouched(true)}
                  required
                  maxLength={24}
                  autoComplete="off"
                  className="w-full rounded-2xl border border-[#dfe5d7] bg-[#fbfbf8] px-4 py-3 text-[#2f3a2f] outline-none transition focus:border-[#98b37d] focus:bg-white focus:shadow-[0_0_0_5px_rgba(134,169,106,0.12)]"
                />
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span className={`font-medium ${usernameState === "available" ? "text-[#6c8f58]" : usernameState === "taken" ? "text-[#b85f4a]" : "text-[#6b756b]"}`}>
                    {usernameHint || "We’ll suggest a username from your email."}
                  </span>
                  {usernameState === "available" && (
                    <button
                      type="button"
                      className="rounded-full bg-[#eef5e7] px-3 py-1 text-xs font-semibold text-[#6c8f58]"
                      onClick={() => setUsernameTouched(true)}
                    >
                      Available
                    </button>
                  )}
                </div>
                {!usernameTouched && emailSuggestion && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => applySuggestion(emailSuggestion)}
                      className="rounded-full border border-[#dbe3d1] bg-[#f7faf4] px-3 py-1.5 text-xs font-semibold text-[#5c665c] transition hover:-translate-y-0.5 hover:bg-white"
                    >
                      Try {emailSuggestion}
                    </button>
                    {buildUsernameAlternatives(emailSuggestion).slice(0, 2).map((alt) => (
                      <button
                        key={alt}
                        type="button"
                        onClick={() => applySuggestion(alt)}
                        className="rounded-full border border-[#dbe3d1] bg-[#f7faf4] px-3 py-1.5 text-xs font-semibold text-[#5c665c] transition hover:-translate-y-0.5 hover:bg-white"
                      >
                        {alt}
                      </button>
                    ))}
                  </div>
                )}
                {usernameState === "taken" && usernameOptions.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {usernameOptions.slice(0, 3).map((alt) => (
                      <button
                        key={alt}
                        type="button"
                        onClick={() => applySuggestion(alt)}
                        className="rounded-full border border-[#dbe3d1] bg-[#f7faf4] px-3 py-1.5 text-xs font-semibold text-[#5c665c] transition hover:-translate-y-0.5 hover:bg-white"
                      >
                        {alt}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#2f3a2f]" htmlFor="signup-country">
                  Country or region
                </label>
                <select
                  id="signup-country"
                  value={countryRegion}
                  onChange={(e) => setCountryRegion(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-[#dfe5d7] bg-[#fbfbf8] px-4 py-3 text-[#2f3a2f] outline-none transition focus:border-[#98b37d] focus:bg-white focus:shadow-[0_0_0_5px_rgba(134,169,106,0.12)]"
                >
                  <option value="">Choose your country or region</option>
                  {countryOptions.map((country) => (
                    <option key={country} value={country}>
                      {country}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-sm leading-6 text-[#6b756b]">
                  This helps Classendo recommend vocabulary, spelling, and classroom content that better fits your students.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#2f3a2f]" htmlFor="signup-user-type">I am a...</label>
                <select id="signup-user-type" value={userType} onChange={(e) => setUserType(e.target.value)} required
                  className="w-full rounded-2xl border border-[#dfe5d7] bg-[#fbfbf8] px-4 py-3 text-[#2f3a2f] outline-none transition focus:border-[#98b37d] focus:bg-white focus:shadow-[0_0_0_5px_rgba(134,169,106,0.12)]">
                  <option value="">Choose one</option>
                  {["Teacher", "Online tutor", "Student", "Parent", "Other"].map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label className="block text-sm font-semibold text-[#2f3a2f]" htmlFor="signup-password">Password</label>
                  <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="text-sm font-semibold text-[#5f7f4b] underline underline-offset-4 hover:text-[#4d6a3d]" aria-controls="signup-password" aria-pressed={showPassword}>
                    {showPassword ? "Hide" : "Show"} password
                  </button>
                </div>
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Create a password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  aria-describedby="signup-password-help"
                  className="w-full rounded-2xl border border-[#dfe5d7] bg-[#fbfbf8] px-4 py-3 text-[#2f3a2f] outline-none transition focus:border-[#98b37d] focus:bg-white focus:shadow-[0_0_0_5px_rgba(134,169,106,0.12)]"
                />
                <p id="signup-password-help" className="mt-2 text-sm leading-6 text-[#6b756b]">Use at least 6 characters. Choose a password you can keep for Classendo.</p>
              </div>

              <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-[#566056]">
                <input
                  type="checkbox"
                  checked={legalAccepted}
                  onChange={(event) => setLegalAccepted(event.target.checked)}
                  required
                  className="mt-1 h-4 w-4 shrink-0 accent-[#6c8f58]"
                />
                <span>
                  I confirm I&apos;m 18+ and agree to the{" "}
                  <Link href="/legal/terms" target="_blank" className="font-semibold underline underline-offset-4">Terms of Service</Link>
                  {" "}and{" "}
                  <Link href="/legal/refunds" target="_blank" className="font-semibold underline underline-offset-4">Cancellation and Refund Policy</Link>.
                </span>
              </label>

              <p className="text-sm leading-6 text-[#6b756b]">Classendo accounts are for adult teachers. By creating an account, you acknowledge the{" "}<Link href="/legal/privacy" target="_blank" className="font-semibold underline underline-offset-4">Privacy Notice</Link>. We use your email for your account, security, and essential Classendo messages. Do not upload identifiable or sensitive pupil information.</p>

              {turnstileSiteKey ? <>
                <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={initializeTurnstile} onError={() => {
                  setTurnstileToken("");
                  setTurnstileState("error");
                  setMessage("The security check could not load. Please refresh the page and try again.");
                }} />
                <div ref={turnstileContainer} aria-live="polite" />
                {turnstileState === "error" || turnstileState === "expired" ? <button type="button" onClick={retryTurnstile} className="text-sm font-semibold text-[#6c8f58] underline">Retry security check</button> : null}
                <p className="text-sm text-[#6b756b]" role="status">{turnstileState === "verified" ? "Security check complete." : turnstileState === "error" ? "Security check unavailable." : turnstileState === "expired" ? "Security check expired." : turnstileState === "ready" ? "Complete the security check to continue." : "Loading security check…"}</p>
              </> : <p className="text-sm text-[#a45d49]" role="alert">Signup protection is temporarily unavailable. Please refresh and try again later.</p>}

              {message && (
                <p role="status" aria-live="polite" className="rounded-2xl border border-[#dbe3d1] bg-[#f7faf4] px-4 py-3 text-sm leading-6 text-[#4c5f49]">
                  {message}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || turnstileState !== "verified" || !turnstileToken}
                className="btn btn-primary w-full px-6 py-4 text-base disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Creating account..." : "Create free account"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-[#5c665c]">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-[#6c8f58] underline underline-offset-4 hover:text-[#5f7f4b]"
              >
                Log in
              </Link>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
