export type IdentifiedEvent = { user_id?: string | null; anonymous_id?: string | null; session_key?: string | null };
export type ExcludedIdentities = { users: Set<string>; anonymous: Set<string>; sessions: Set<string> };
export function includeReportEvent(event: IdentifiedEvent, exclusions: ExcludedIdentities) {
  // An authenticated event has a known owner even when a browser is shared.
  if (event.user_id) return !exclusions.users.has(event.user_id);
  return !(event.anonymous_id && exclusions.anonymous.has(event.anonymous_id))
    && !(event.session_key && exclusions.sessions.has(event.session_key));
}
