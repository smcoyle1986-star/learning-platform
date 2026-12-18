const key = "classendo-download-membership-prompt";
let fallback = "";

export function mayShowMembershipPrompt() {
  let value = fallback;
  try { value = localStorage.getItem(key) ?? value; } catch { /* Keep this session's preference. */ }
  return value !== "never" && (!Number(value) || Date.now() - Number(value) >= 86_400_000);
}

export function recordMembershipPrompt(never = false) {
  fallback = never ? "never" : String(Date.now());
  try { localStorage.setItem(key, fallback); } catch { /* Keep this session's preference. */ }
}
