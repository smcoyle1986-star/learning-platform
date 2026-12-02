import { strict as assert } from "node:assert";
import { test } from "node:test";
import type { User } from "@supabase/supabase-js";
import { inPeriod, kstDay, reportingPeriod } from "./periods";
import { completedRegistration, configuredExclusions, excludedAccount, membership } from "./population";
import { cohortRate, formatMeasurement, measured, unavailable } from "./values";
import { qualifiesMeaningfulActivity, reusedOnAnotherDay } from "./definitions";

const now = new Date("2026-11-30T16:00:00Z"); // Dec 1, 01:00 KST
const user = (provider: string, metadata = {}) => ({ id: "11111111-1111-1111-1111-111111111111", created_at: "2026-11-20T00:00:00Z", app_metadata: { provider }, user_metadata: metadata }) as User;
test("KST complete-day boundaries, comparison and partial periods", () => {
  const p = reportingPeriod({}, now);
  assert.equal(p.start, "2026-10-31T15:00:00.000Z");
  assert.equal(p.end, "2026-11-30T15:00:00.000Z");
  assert.equal(p.previous?.end, p.start);
  assert.equal(inPeriod(p.start, p), true); assert.equal(inPeriod(p.end, p), false);
  assert.equal(kstDay("2026-11-30T15:00:00Z"), "2026-12-01");
  assert.equal(reportingPeriod({ period: "today" }, now).previous, null);
  assert.equal(reportingPeriod({ period: "custom", from: "2026-11-30", to: "2026-12-01" }, now).partial, true);
  assert.throws(() => reportingPeriod({ period: "custom", from: "2026-02-30", to: "2026-03-01" }, now));
});
test("signup completion and conservative exclusions", () => {
  assert.equal(completedRegistration(user("email"), null).state, "complete");
  assert.equal(completedRegistration(user("google"), null).state, "unknown");
  assert.equal(completedRegistration(user("google"), { username: "", country_region: "", user_type: "" }).state, "incomplete");
  assert.equal(completedRegistration(user("google"), null, { signup_conversion_id: "receipt", signup_conversion_claimed_at: "2026-11-25T00:00:00Z" }).state, "complete");
  assert.equal(completedRegistration(user("other"), null).state, "unknown");
  assert.equal(excludedAccount(user("email"), new Set([user("email").id]), new Set()), true);
  assert.equal(excludedAccount(user("email", { classendo_test: true }), new Set(), new Set()), false);
  assert.throws(() => configuredExclusions("not-a-uuid"));
});
test("welcome trial, rewards, grants and Stripe state do not imply payment", () => {
  const trial = { premium_trial_used: true, premium_trial_started_at: "2026-11-10T00:00:00Z", premium_trial_ends_at: "2026-12-05T00:00:00Z" };
  assert.equal(membership(trial, {}, now).trial, true);
  assert.equal(membership({ ...trial, premium_trial_ends_at: "2026-11-29T00:00:00Z" }, {}, now).free, true);
  assert.equal(membership({}, { entitlement: "premium", revoked_at: null, expires_at: null }, now).complimentary, true);
  const stripe = { subscription_tier: "premium", subscription_status: "active", stripe_livemode: true, stripe_subscription_id: "sub_1" };
  assert.equal(membership(stripe, {}, now).paymentBacked, null);
  assert.equal(membership({ ...stripe, subscription_status: "trialing" }, {}, now, true).paymentBacked, false);
  assert.equal(membership(stripe, {}, now, true).paymentBacked, true);
});
test("outcomes and unavailable states never manufacture results", () => {
  assert.equal(qualifiesMeaningfulActivity("platform", "lesson_set_created"), true);
  assert.equal(qualifiesMeaningfulActivity("platform", "page_view"), false);
  assert.equal(qualifiesMeaningfulActivity("platform", "lesson_set_saved"), false);
  assert.equal(reusedOnAnotherDay(["2026-11-30", "2026-11-30"]), false);
  assert.equal(reusedOnAnotherDay(["2026-11-30", "2026-12-01"]), true);
  assert.equal(cohortRate(2, 1, true).state, "failed");
  assert.equal(cohortRate(0, 0, true).state, "unavailable");
  assert.equal(cohortRate(1, 2, false).state, "unavailable");
  assert.equal(formatMeasurement(measured(0)), "0");
  assert.equal(formatMeasurement(unavailable("not recorded")), "Unavailable");
});


test("exclude identified internal activity without excluding another account on a shared browser", async () => {
  const { includeReportEvent } = await import("./event-exclusion");
  const blocked = { users: new Set(["internal"]), anonymous: new Set(["guest-linked"]), sessions: new Set(["shared"]) };
  assert.equal(includeReportEvent({ user_id: "internal" }, blocked), false);
  assert.equal(includeReportEvent({ anonymous_id: "guest-linked" }, blocked), false);
  assert.equal(includeReportEvent({ session_key: "shared" }, blocked), false);
  assert.equal(includeReportEvent({ user_id: "teacher", session_key: "shared" }, blocked), true);
  assert.equal(includeReportEvent({ anonymous_id: "unknown" }, blocked), true);
});
