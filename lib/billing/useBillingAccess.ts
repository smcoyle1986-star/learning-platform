"use client";

import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState } from "react";

import { supabase, supabaseReady } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import {
  canAccessGame,
  canAccessWorksheetType,
  canUsePremiumImageVariations,
  canUsePrintableOptions,
} from "@/lib/billing/access";
import type { BillingAccessSnapshot } from "@/lib/billing/types";
import type { WorksheetType } from "@/lib/worksheets/types";

type BillingState = {
  access: BillingAccessSnapshot | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  canAccessGame: (gameId: string) => boolean;
  canAccessWorksheetType: (worksheetType: WorksheetType) => boolean;
  canUsePrintableOptions: boolean;
  canUsePremiumImageVariations: boolean;
};

const BillingAccessContext = createContext<BillingState | null>(null);

function useBillingAccessState(): BillingState {
  const [access, setAccess] = useState<BillingAccessSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, loading: authLoading } = useAuth();
  const [owner, setOwner] = useState<string | null | undefined>(undefined);
  const resolvedOwner = useRef<string | null | undefined>(undefined);
  const currentOwner = useRef<string | null | undefined>(undefined);
  const version = useRef(0);
  const refreshInFlight = useRef<{ owner: string | null; promise: Promise<void> } | null>(null);

  const refresh = useCallback(async () => {
    await supabaseReady;
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    const id = session?.user.id ?? null;
    if (currentOwner.current !== undefined && currentOwner.current !== id) return;
    if (refreshInFlight.current?.owner === id) return refreshInFlight.current.promise;
    currentOwner.current = id;
    const requestVersion = ++version.current;
    if (resolvedOwner.current !== id) setLoading(true);
    setError(null);

    const promise = (async () => {
      try {
        const response = await fetch("/api/billing/access", {
          headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
          cache: "no-store",
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload) throw new Error(String(payload?.error ?? "Failed to load billing access."));
        if (requestVersion !== version.current) return;
        resolvedOwner.current = id;
        setOwner(id);
        setAccess(payload);
      } catch (nextError: unknown) {
        if (requestVersion !== version.current) return;
        resolvedOwner.current = undefined;
        setOwner(undefined);
        setAccess(null);
        setError(nextError instanceof Error ? nextError.message : "Failed to load billing access.");
      } finally {
        if (requestVersion === version.current) {
          setLoading(false);
          refreshInFlight.current = null;
        }
      }
    })();
    refreshInFlight.current = { owner: id, promise };
    await promise;
  }, []);

  useEffect(() => {
    void refresh();
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") return;
      const id = session?.user.id ?? null;
      if (currentOwner.current !== id) {
        ++version.current;
        currentOwner.current = id;
        resolvedOwner.current = undefined;
        refreshInFlight.current = null;
        setOwner(undefined);
        setAccess(null);
        setLoading(true);
      }
      // Supabase can emit SIGNED_IN again when a tab becomes visible.
      // Revalidate membership without unmounting the current account's UI.
      setTimeout(() => void refresh(), 0);
    });
    return () => listener.subscription.unsubscribe();
  }, [refresh]);

  const visibleAccess = !authLoading && owner === (user?.id ?? null) ? access : null;

  return {
    access: visibleAccess,
    loading: authLoading || (visibleAccess === null && loading),
    error,
    refresh,
    canAccessGame: (gameId: string) => (visibleAccess ? canAccessGame(visibleAccess, gameId) : false),
    canAccessWorksheetType: (worksheetType: WorksheetType) =>
      access ? canAccessWorksheetType(access, worksheetType) : false,
    canUsePrintableOptions: visibleAccess ? canUsePrintableOptions(visibleAccess) : false,
    canUsePremiumImageVariations: visibleAccess ? canUsePremiumImageVariations(visibleAccess) : false,
  };
}

export function BillingAccessProvider({ children }: { children: React.ReactNode }) {
  const billing = useBillingAccessState();
  return createElement(BillingAccessContext.Provider, { value: billing }, children);
}

export function useBillingAccess(): BillingState {
  const shared = useContext(BillingAccessContext);
  if (!shared) {
    throw new Error("useBillingAccess must be used within BillingAccessProvider");
  }
  return shared;
}
