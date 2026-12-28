import test from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getBillingAccessForUser } from "./access";

const past = new Date(Date.now() - 86400000).toISOString();
const future = new Date(Date.now() + 86400000).toISOString();

async function check(subscription: Record<string, unknown>) {
  const calls: string[] = [];
  const db = {
    from(table: string) {
      return {
        select() { return this; },
        eq() { return this; },
        async maybeSingle() {
          return { data: table === "user_subscriptions" ? { user_id: "synthetic", ...subscription } : null, error: null };
        },
      };
    },
    async rpc(name: string) { calls.push(name); return { error: null }; },
  };
  const access = await getBillingAccessForUser(db as unknown as SupabaseClient, "synthetic");
  return { access, calls };
}

test("reconciliation follows entitlement transitions and preserves assigned Free access", async () => {
  const rpc = ["reconcile_basic_lesson_set_access"];
  const trial = { subscription_tier: "free", subscription_status: "free", premium_trial_used: true, premium_trial_started_at: past };
  const active = await check({ ...trial, premium_trial_ends_at: future });
  assert.equal(active.access.isPremium, true);
  assert.deepEqual(active.calls, []);
  const expired = await check({ ...trial, premium_trial_ends_at: past });
  assert.equal(expired.access.isPremium, false);
  assert.equal(expired.access.welcomeTrial.expiredNoticeRequired, true);
  assert.deepEqual(expired.calls, rpc);
  const downgraded = await check({ subscription_tier: "free", subscription_status: "canceled" });
  assert.equal(downgraded.access.isPremium, false);
  assert.deepEqual(downgraded.calls, rpc);
  const assigned = await check({ ...trial, premium_trial_ends_at: past, basic_lesson_access_assigned_at: past });
  assert.equal(assigned.access.isPremium, false);
  assert.deepEqual(assigned.calls, []);
  const premium = await check({ subscription_tier: "premium", subscription_status: "active", basic_lesson_access_assigned_at: past });
  assert.equal(premium.access.isPremium, true);
  assert.deepEqual(premium.calls, []);
});
