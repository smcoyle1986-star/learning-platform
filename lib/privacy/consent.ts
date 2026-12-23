export const COOKIE_CONSENT_KEY = "classendo-cookie-consent";
const DECLINED_THIS_SESSION_COOKIE = "classendo-analytics-declined";
export const COOKIE_CONSENT_EVENT = "classendo-cookie-consent-changed";
export const OPEN_COOKIE_PREFERENCES_EVENT = "classendo-open-cookie-preferences";

export type CookieConsent = {
  analytics: boolean;
  decidedAt: string;
  version: 1 | 2;
};

// The local learning experiment needs a fresh, specifically described choice.
// The existing production consent version is unchanged.
function consentVersion(): 1 | 2 {
  return process.env.NEXT_PUBLIC_CLASSENDO_ENV === "local" || process.env.NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED === "true" ? 2 : 1;
}

export function readCookieConsent(): CookieConsent | null {
  if (typeof window === "undefined") return null;

  try {
    const value = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!value) return null;
    const parsed = JSON.parse(value) as Partial<CookieConsent>;
    if ((parsed.version !== 1 && parsed.version !== 2) || (consentVersion() === 2 && parsed.version !== 2) || typeof parsed.analytics !== "boolean") return null;
    if (!parsed.analytics && !document.cookie.split(";").some((cookie) => cookie.trim() === `${DECLINED_THIS_SESSION_COOKIE}=yes`)) return null;
    if (parsed.analytics && parsed.version === 2 && process.env.NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED === "true") setLearningConsentCookie(true);
    return parsed as CookieConsent;
  } catch {
    return null;
  }
}

function setLearningConsentCookie(accepted: boolean) {
  const secure = window.location?.protocol === "https:" ? "; Secure" : "";
  document.cookie = `classendo-analytics-consent=${accepted ? "accepted-v2" : ""}; Max-Age=${accepted ? 31536000 : 0}; Path=/; SameSite=Lax${secure}`;
}

export function saveCookieConsent(analytics: boolean) {
  const consent: CookieConsent = {
    analytics,
    decidedAt: new Date().toISOString(),
    version: consentVersion(),
  };
  window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(consent));
  if (consent.version === 2 || !analytics) setLearningConsentCookie(analytics);
  document.cookie = analytics
    ? `${DECLINED_THIS_SESSION_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`
    : `${DECLINED_THIS_SESSION_COOKIE}=yes; Path=/; SameSite=Lax`;
  window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_EVENT, { detail: consent }));
  return consent;
}

export function hasAnalyticsConsent() {
  return readCookieConsent()?.analytics === true;
}
