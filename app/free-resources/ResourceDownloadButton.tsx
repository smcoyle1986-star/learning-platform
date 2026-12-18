"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { libraryJourney, resourceBrowserCookie } from "@/lib/free-resources/resource-catalogue/library-feature";
import styles from "./catalogue.module.css";

type Allowance = { allowed: boolean; limit: number | null; remaining: number | null; resetsAt: string | null };
const onAllowance = createContext<(value: Allowance | null) => void>(() => {});
let fallbackId: string | undefined;

function browserId() {
  const existing = document.cookie.split("; ").find((cookie) => cookie.startsWith(`${resourceBrowserCookie}=`));
  if (existing) return existing.split("=")[1];
  try {
    fallbackId = sessionStorage.getItem(resourceBrowserCookie) || fallbackId || crypto.randomUUID();
    sessionStorage.setItem(resourceBrowserCookie, fallbackId);
  } catch { fallbackId ||= crypto.randomUUID(); }
  document.cookie = `${resourceBrowserCookie}=${fallbackId}; Path=/; Max-Age=172800; SameSite=Lax; Secure`;
  return fallbackId;
}

export function ResourceDownloadFeedback({ resourceId, children }: { resourceId: string; children: ReactNode }) {
  const [allowance, setAllowance] = useState<Allowance | null>(null);
  const reset = allowance?.resetsAt && new Intl.DateTimeFormat(undefined, {
    weekday: "short", hour: "numeric", minute: "2-digit",
  }).format(new Date(allowance.resetsAt));
  return (
    <onAllowance.Provider value={setAllowance}>
      <div role="status" aria-live="polite">
        {allowance && !allowance.allowed && <div className={styles.downloadStatus}>
          <strong>You’ve used your guest downloads for this window.</strong>
          <p>Browse, preview or download the same resources again. {reset && `Your allowance resets ${reset}.`}</p>
          <p><a href={libraryJourney(resourceId, "signup")}>Create a free account</a> for unlimited free-resource downloads. No paid subscription needed. <a href={libraryJourney(resourceId, "login")}>Log in</a></p>
        </div>}
        {allowance?.allowed && allowance.remaining === 1 && <p className={styles.downloadStatus}>
          One guest resource left. <a href={libraryJourney(resourceId, "signup")}>Create a free account</a> for unlimited free-resource downloads. No paid subscription needed.
        </p>}
      </div>
      {children}
    </onAllowance.Provider>
  );
}

export default function ResourceDownloadButton({ endpoint, label, access, resourceId }: {
  endpoint: string; label: string; access: string; resourceId: string;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<"sign-in" | "premium" | "rate" | "unavailable" | null>(null);
  const reportAllowance = useContext(onAllowance);

  async function requestDownload() {
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST", cache: "no-store", headers: { "x-resource-browser": browserId() },
      });
      const data: { code?: string; url?: string; allowance?: Allowance } = await response.json();
      if (data.allowance) reportAllowance(data.allowance);
      if (response.ok && data.url) {
        const link = document.createElement("a");
        link.href = data.url;
        link.rel = "noreferrer";
        document.body.append(link);
        link.click();
        window.dispatchEvent(new CustomEvent("classendo-resource-download", { detail: resourceId }));
        if (endpoint.split("/").at(-2) === "complete") {
          window.dispatchEvent(new CustomEvent("classendo-weekly-download", { detail: resourceId }));
        }
        link.remove();
      } else if (data.code !== "guest_limit") {
        setMessage(data.code === "sign_in_required" ? "sign-in"
          : data.code === "premium_required" ? "premium"
          : data.code === "too_many_requests" ? "rate" : "unavailable");
      }
    } catch {
      setMessage("unavailable");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.downloadAction}>
      <button type="button" disabled={pending} aria-busy={pending} onClick={requestDownload}>
        <span>{label}</span>
        <small>{pending ? "Preparing…" : access}</small>
      </button>
      <div role="status">
        {message === "sign-in" && <p>Premium download. <a href={libraryJourney(resourceId, "login")}>Log in</a> or <a href={libraryJourney(resourceId, "upgrade")}>View Premium</a>.</p>}
        {message === "premium" && <p>Get the editable Word version with Premium and adapt it for your class. <a href={libraryJourney(resourceId, "upgrade")}>View Premium</a>.</p>}
        {message === "rate" && <p>Try again in a minute.</p>}
        {message === "unavailable" && <p>The download is unavailable right now. Try again in a moment.</p>}
      </div>
    </div>
  );
}
