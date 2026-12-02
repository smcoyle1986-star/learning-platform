import "server-only";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { configuredExclusions, excludedAccount } from "./population";

export { includeReportEvent } from "./event-exclusion";

/** Fail closed if the finite reporting safeguard is reached; don't silently under-exclude. */
export async function getReportingExclusions(includeInternal: boolean) {
  const empty = { users: new Set<string>(), anonymous: new Set<string>(), sessions: new Set<string>() };
  if (includeInternal) return empty;
  const db = getSupabaseAdmin();
  const admins = new Set<string>();
  for (let offset = 0; offset < 10000; offset += 500) {
    const r = await db.from("admin_memberships").select("user_id").order("user_id").range(offset, offset + 499);
    if (r.error) throw r.error;
    for (const row of r.data) admins.add(String(row.user_id));
    if (r.data.length < 500) break;
    if (offset === 9500) throw new Error("Internal account exclusion limit reached.");
  }
  const configured = configuredExclusions(process.env.ADMIN_REPORTING_EXCLUDED_USER_IDS ?? "");
  const excluded = new Set([...admins, ...configured]);
  for (let page = 1; page <= 20; page++) {
    const r = await db.auth.admin.listUsers({ page, perPage: 500 });
    if (r.error) throw r.error;
    for (const user of r.data.users) if (excludedAccount(user, admins, configured)) excluded.add(user.id);
    if (r.data.users.length < 500) break;
    if (page === 20) throw new Error("Account exclusion scan limit reached.");
  }
  const anonymous = new Set<string>(), sessions = new Set<string>();
  const ids = [...excluded];
  for (let offset = 0; offset < ids.length; offset += 100) {
    const chunk = ids.slice(offset, offset + 100);
    for (const [table, column, target] of [["analytics_anonymous_account_links", "anonymous_id", anonymous], ["analytics_session_account_links", "session_key", sessions]] as const) {
      for (let start = 0; start < 10000; start += 500) {
        const r = await db.from(table).select(column).in("user_id", chunk).order(column).range(start, start + 499);
        if (r.error) throw r.error;
        for (const row of r.data) { const value = (row as unknown as Record<string, unknown>)[column]; if (typeof value === "string") target.add(value); }
        if (r.data.length < 500) break;
        if (start === 9500) throw new Error("Internal identity link limit reached.");
      }
    }
  }
  return { users: excluded, anonymous, sessions };
}
