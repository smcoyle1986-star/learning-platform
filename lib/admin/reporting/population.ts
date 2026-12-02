import type { User } from "@supabase/supabase-js";
import { hasCompletedGoogleOnboarding, type GoogleProfile } from "@/lib/auth/google-auth-state";
export type Row = Record<string, unknown>;
const iso = (v: unknown) => typeof v === "string" && Number.isFinite(Date.parse(v)) ? v : null;
export function completedRegistration(user: User, profile: GoogleProfile, verification?: Row) {
  if (user.is_anonymous) return { state: "incomplete" as const, at: null };
  const provider = user.app_metadata?.provider;
  if (provider === "email") return { state: "complete" as const, at: iso(user.created_at) };
  if (provider !== "google") return { state: "unknown" as const, at: null };
  const receipt = verification?.signup_conversion_id && iso(verification.signup_conversion_claimed_at);
  if (receipt) return { state: "complete" as const, at: receipt as string };
  if (!profile) return { state: "unknown" as const, at: null };
  if (!hasCompletedGoogleOnboarding(profile, user.user_metadata)) return { state: "incomplete" as const, at: null };
  const terms = iso(user.user_metadata?.terms_accepted_at);
  return { state: "complete" as const, at: terms && Date.parse(terms) >= Date.parse(user.created_at) ? terms : null };
}
export function excludedAccount(user: User, administrators: ReadonlySet<string>, configuredIds: ReadonlySet<string>) {
  // Never infer test status from a name, country, email domain or user-editable metadata.
  return administrators.has(user.id) || configuredIds.has(user.id)
    || user.app_metadata?.classendo_internal === true || user.app_metadata?.classendo_test === true;
}
export function configuredExclusions(value: string) {
  const ids = value.split(",").map(v => v.trim()).filter(Boolean);
  if (ids.some(id => !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id))) throw new Error("Invalid reporting exclusion configuration.");
  return new Set(ids);
}
export function membership(subscription: Row = {}, grant: Row = {}, now = new Date(), paymentEvidence: boolean | null = null) {
  const future = (value: unknown) => Boolean(iso(value) && Date.parse(String(value)) > now.getTime());
  const trial = subscription.premium_trial_used === true && Boolean(iso(subscription.premium_trial_started_at)) && future(subscription.premium_trial_ends_at);
  const complimentary = grant.entitlement === "premium" && !grant.revoked_at && (!grant.expires_at || future(grant.expires_at));
  const stripeAccess = subscription.subscription_tier === "premium" && ["active", "trialing", "past_due"].includes(String(subscription.subscription_status));
  const live = subscription.stripe_livemode === true && Boolean(subscription.stripe_subscription_id);
  return { trial, complimentary, free: !trial && !complimentary && !stripeAccess,
    source: stripeAccess ? live ? "stripe_live" : "stripe_test_or_unknown" : complimentary ? "complimentary" : trial ? "welcome_trial" : "free",
    // Reporting evidence only. This never changes billing or application entitlements.
    paymentBacked: !live || !stripeAccess || subscription.subscription_status === "trialing" ? false : paymentEvidence };
}
