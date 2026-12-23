/** Only account IDs (or the guest marker) are kept locally for deletion retry. */
export type WithdrawalOwner = string | null;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function pendingWithdrawalOwners(value: string | null): WithdrawalOwner[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    const entries = Array.isArray(parsed) ? parsed : [parsed?.owner];
    return [...new Set(entries.filter((entry): entry is WithdrawalOwner => entry === null || (typeof entry === 'string' && UUID.test(entry))))];
  } catch { return []; }
}
export function addPendingWithdrawal(value: string | null, owner: WithdrawalOwner) {
  const owners = pendingWithdrawalOwners(value);
  if (!owners.includes(owner)) owners.push(owner);
  return JSON.stringify(owners);
}
export function removePendingWithdrawal(value: string | null, owner: WithdrawalOwner) {
  return JSON.stringify(pendingWithdrawalOwners(value).filter(item => item !== owner));
}
