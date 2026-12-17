"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { libraryJourney } from "@/lib/free-resources/resource-catalogue/library-feature";
import styles from "./catalogue.module.css";

const endpoint = "/api/resource-library/favourites";

export default function ResourceFavourite({ resourceId, initiallySaved }: {
  resourceId: string; initiallySaved?: boolean;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [saved, setSaved] = useState(initiallySaved ?? false);
  const [status, setStatus] = useState("");
  const [invite, setInvite] = useState(false);
  const [checking, setChecking] = useState(initiallySaved === undefined);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (initiallySaved !== undefined || !user?.id) return;
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch(`${endpoint}?resource=${encodeURIComponent(resourceId)}`, {
          cache: "no-store", signal: controller.signal,
        });
        if (response.ok && !controller.signal.aborted) {
          const value = await response.json();
          if (controller.signal.aborted) return;
          setSaved(value.saved === true);
          setStatus(value.downloaded ? "Downloaded" : value.worksheetDownloaded ? "Individual worksheet downloaded" : "");
        }
      } catch {}
      finally { if (!controller.signal.aborted) setChecking(false); }
    }
    const changed = (event: Event) => {
      if ((event as CustomEvent<string>).detail === resourceId) void refresh();
    };
    void refresh();
    window.addEventListener("classendo-resource-download", changed);
    return () => {
      controller.abort();
      window.removeEventListener("classendo-resource-download", changed);
    };
  }, [initiallySaved, resourceId, user?.id]);

  async function toggle() {
    if (!user && initiallySaved === undefined) { setInvite(!invite); return; }
    setSaving(true);
    setFailed(false);
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resourceId, saved: !saved }),
      });
      if (!response.ok) throw new Error("Favourite not updated");
      setSaved(!saved);
      if (initiallySaved !== undefined) router.refresh();
    } catch { setFailed(true); }
    finally { setSaving(false); }
  }

  return (
    <div>
      <button type="button" className={styles.favouriteButton} aria-pressed={Boolean(user) && saved}
        disabled={saving || (initiallySaved === undefined && (loading || Boolean(user) && checking))} onClick={toggle}>
        <Bookmark size={16} fill={user && saved ? "currentColor" : "none"} />
        {user && saved ? "Remove from Favourites" : "Save to Favourites"}
      </button>
      {user && status && <p className="mt-1 text-sm font-semibold text-[#36573b]" role="status">{status}</p>}
      {!user && invite && <p className="mt-1 text-sm"><a className="underline" href={libraryJourney(resourceId, "signup")}>Create a free account</a> to save favourites across your devices.</p>}
      {failed && <p role="status">Could not update Favourites. Try again.</p>}
    </div>
  );
}
