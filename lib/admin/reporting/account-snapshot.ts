import "server-only";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { completedRegistration, configuredExclusions, excludedAccount, membership, type Row } from "./population";
import { inPeriod, type ReportPeriod } from "./periods";
import { measured, unavailable } from "./values";
import { acquisitionSummary, type AcquisitionRecord } from "./acquisition";
import type { User } from "@supabase/supabase-js";

/** Bounded read-only interim snapshot. Never silently present a truncated result as complete. */
export async function getAccountReport(period: ReportPeriod, includeInternal = false, now = new Date()) {
  const db = getSupabaseAdmin();
  const users: User[] = [];
  let truncated = false;
  for (let page = 1; page <= 20; page++) {
    const result = await db.auth.admin.listUsers({ page, perPage: 500 });
    if (result.error) throw result.error;
    users.push(...result.data.users);
    if (result.data.users.length < 500) break;
    if (page === 20) truncated = true;
  }
  const administrators = new Set<string>();
  // Admin membership table is expected to be small, but paginate so an API cap cannot silently distort exclusions.
  for (let offset = 0; offset < 10_000; offset += 500) {
    const result = await db.from("admin_memberships").select("user_id").order("user_id").range(offset, offset + 499);
    if (result.error) throw result.error;
    for (const row of result.data) administrators.add(String(row.user_id));
    if (result.data.length < 500) break;
    if (offset === 9500) truncated = true;
  }
  const ids = users.map(user => user.id);
  const profiles = new Map<string, Row>();
  const verifications = new Map<string, Row>();
  const subscriptions = new Map<string, Row>();
  const grants = new Map<string, Row>();
  const attribution = new Map<string, Row>();
  for (let offset = 0; offset < ids.length; offset += 100) {
    const batch = ids.slice(offset, offset + 100);
    const results = await Promise.all([
      db.from("profiles").select("id,username,country_region,user_type").in("id", batch),
      db.from("classendo_email_verifications").select("user_id,signup_conversion_id,signup_conversion_claimed_at,normalized_email,verified_at").in("user_id", batch),
      db.from("user_subscriptions").select("user_id,subscription_tier,subscription_status,premium_trial_used,premium_trial_started_at,premium_trial_ends_at,stripe_livemode,stripe_subscription_id,stripe_customer_id").in("user_id", batch),
      db.from("admin_user_entitlements").select("user_id,entitlement,expires_at,revoked_at").in("user_id", batch),
      db.from("signup_attributions").select("user_id,utm_source,utm_medium,utm_campaign,referrer_host,landing_path").in("user_id", batch),
    ]);
    for (const result of results) if (result.error) throw result.error;
    for (const [index, map] of [profiles, verifications, subscriptions, grants, attribution].entries()) {
      const rows = results[index].data ?? [];
      if (rows.length >= 1000) truncated = true;
      for (const item of rows) { const row = item as unknown as Row; map.set(String(row[index === 0 ? "id" : "user_id"]), row); }
    }
  }
  const configured = configuredExclusions(process.env.ADMIN_REPORTING_EXCLUDED_USER_IDS ?? "");
  let completed = 0, newlyCompleted = 0, previousCompleted = 0, unknown = 0, missingDates = 0, excluded = 0;
  let trial = 0, complimentary = 0, free = 0, stripe = 0, stripeTrial = 0;
  const acquisitionRecords: AcquisitionRecord[] = [];
  const excludedUserIds = new Set<string>();
  for (const user of users) {
    if (!includeInternal && excludedAccount(user, administrators, configured)) { excluded++; excludedUserIds.add(user.id); continue; }
    const registration = completedRegistration(user, profiles.get(user.id) as { username?: string | null; country_region?: string | null; user_type?: string | null } | undefined ?? null, verifications.get(user.id));
    if (registration.state === "unknown") { unknown++; continue; }
    if (registration.state !== "complete") continue;
    completed++;
    if (!registration.at) missingDates++;
    else {
      if (inPeriod(registration.at, period)) newlyCompleted++;
      if (period.previous && inPeriod(registration.at, period.previous)) previousCompleted++;
    }
    const subscription = subscriptions.get(user.id);
    const verification = verifications.get(user.id);
    const attr = attribution.get(user.id);
    const profile = profiles.get(user.id);
    const text = (v: unknown) => typeof v === "string" && v.trim() ? v : null;
    const verified = verification
      ? Boolean(user.email && text(verification.normalized_email)?.toLowerCase() === user.email.trim().toLowerCase() && verification.verified_at)
      : Boolean(user.email_confirmed_at);
    acquisitionRecords.push({ userId:user.id, stripeCustomerId:subscription?.stripe_livemode === true ? text(subscription?.stripe_customer_id) : null, registeredAt: registration.at, method: user.app_metadata?.provider === "google" ? "Google" : user.app_metadata?.provider === "email" ? "Email" : "Unknown", country:text(profile?.country_region), role:text(profile?.user_type), verified,
      trialAt:text(subscription?.premium_trial_started_at), trialEndsAt:text(subscription?.premium_trial_ends_at), source:text(attr?.utm_source),medium:text(attr?.utm_medium),campaign:text(attr?.utm_campaign),referrer:text(attr?.referrer_host),landing:text(attr?.landing_path) });
    const access = membership(subscription, grants.get(user.id), now);
    if (access.trial) trial++;
    if (access.complimentary) complimentary++;
    if (access.free) free++;
    if (access.source === "stripe_live") {
      stripe++;
      if (subscription?.subscription_status === "trialing") stripeTrial++;
    }
  }
  const complete = !truncated && unknown === 0;
  const note = `${unknown} accounts have unknown completion; ${excluded} known internal/test accounts excluded${truncated ? "; account scan reached its safety limit" : ""}.`;
  return {
    acquisition: acquisitionSummary(acquisitionRecords, period, complete && missingDates === 0, `${note} ${missingDates} completed accounts lack a trustworthy completion date.`),
    completed: measured(completed, note, complete),
    newCompleted: measured(newlyCompleted, `${note} ${missingDates} completed accounts lack a trustworthy completion date.`, complete && missingDates === 0),
    previousCompleted: period.previous ? measured(previousCompleted, note, complete && missingDates === 0) : unavailable("No equivalent complete comparison period."),
    trial: measured(trial, note, complete), complimentary: measured(complimentary, note, complete), free: measured(free, note, complete),
    stripe: measured(stripe, note, complete), stripeTrial: measured(stripeTrial, note, complete),
    paying: unavailable("Live payment evidence has not been reconciled."), excluded, unknown, missingDates, excludedUserIds, exclusionComplete:!truncated, records:acquisitionRecords, asOf:now.toISOString(),
  };
}
