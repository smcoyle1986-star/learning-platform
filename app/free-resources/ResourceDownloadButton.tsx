"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useClassAccess, useTeachingClasses } from "@/app/dashboard/classes/ClassProgress";
import { mayShowMembershipPrompt, recordMembershipPrompt } from "./membership-prompt";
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

export function ResourceDownloadFeedback({ resourceId, children, weekly = false }: { resourceId: string; children: ReactNode; weekly?: boolean }) {
  const [allowance, setAllowance] = useState<Allowance | null>(null);
  const { user, premium, loading } = useClassAccess();
  const classes = useTeachingClasses(premium && !weekly, user?.id);
  const [notice, setNotice] = useState<"guest" | "free" | "classes" | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  useEffect(() => {
    function onDownload(event: Event) {
      if ((event as CustomEvent<string>).detail === resourceId) setDownloaded(true);
    }
    window.addEventListener("classendo-resource-download", onDownload);
    return () => window.removeEventListener("classendo-resource-download", onDownload);
  }, [resourceId]);
  useEffect(() => {
    if (!downloaded || loading || (premium && !weekly && !classes)) return;
    setDownloaded(false);
    if (!mayShowMembershipPrompt()) return;
    if (!user) setNotice("guest");
    else if (!premium) setNotice("free");
    else if (!weekly && classes && !classes.error && !classes.items.some(item => !item.archived)) setNotice("classes");
    else return;
    recordMembershipPrompt();
  }, [downloaded, user, premium, loading, weekly, classes]);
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
      {notice && <div className={styles.downloadStatus} role="status">
        {notice === "guest" && <p>A free account keeps your download history, favourites and personal resource progress together. <a href={libraryJourney(resourceId, "signup")}>Create a free account</a>.</p>}
        {notice === "free" && <p>With Premium, create classes and track each class’s progress separately. <a href={libraryJourney(resourceId, "upgrade")}>Explore Premium</a>.</p>}
        {notice === "classes" && <p>Create a class to track its spelling and writing progress. <a href="/dashboard/classes">Create a class</a>.</p>}
        <button type="button" onClick={() => setNotice(null)}>Dismiss</button>{" · "}<button type="button" onClick={() => { recordMembershipPrompt(true); setNotice(null); }}>Don’t show again</button>
      </div>}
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
