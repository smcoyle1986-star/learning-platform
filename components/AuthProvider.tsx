"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { supabase, supabaseReady } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";
import { fetchProfileByUserId, type UserProfile } from "@/lib/auth/profile";
import { adoptGuestLessonTray, switchLessonTrayOwner } from "@/lib/lessons/tray";
import { clearLessonOwnershipCacheForAccount } from "@/lib/lessons/ownership";

type AuthContextType = {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const previousUserId = useRef<string | null>(null);
  const profileRequest = useRef<{ userId: string; promise: ReturnType<typeof fetchProfileByUserId> } | null>(null);
  const loadedProfileId = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const syncProfile = async (nextUser: User | null, forceProfile = false) => {
      const nextUserId = nextUser?.id ?? null;
      if (previousUserId.current !== nextUserId) {
        clearLessonOwnershipCacheForAccount(previousUserId.current);
        previousUserId.current = nextUserId;
        loadedProfileId.current = null;
        profileRequest.current = null;
        setProfile(null);
      }
      try {
        switchLessonTrayOwner(nextUser?.id ?? null);
      } catch (error) {
        console.error("Could not safely initialise the lesson tray:", error);
        if (mounted) { setUser(null); setProfile(null); setLoading(false); }
        return;
      }
      if (nextUser) adoptGuestLessonTray();
      setUser(nextUser);

      if (!nextUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      if (!forceProfile && loadedProfileId.current === nextUser.id) { setLoading(false); return; }
      if (forceProfile || !profileRequest.current || profileRequest.current.userId !== nextUser.id) {
        profileRequest.current = { userId: nextUser.id, promise: fetchProfileByUserId(nextUser.id) };
      }
      const request = profileRequest.current;
      try {
        const nextProfile = await request.promise;
        if (!mounted || previousUserId.current !== nextUser.id || profileRequest.current !== request) return;
        loadedProfileId.current = nextUser.id;
        setProfile(nextProfile);
      } catch (error) {
        console.warn("AuthProvider: failed to load profile:", error);
        if (!mounted || previousUserId.current !== nextUser.id || profileRequest.current !== request) return;
        setProfile(null);
      } finally {
        if (profileRequest.current === request) profileRequest.current = null;
        if (mounted && previousUserId.current === nextUser.id) setLoading(false);
      }
    };

    const loadInitialSession = async () => {
      try {
        await supabaseReady;
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!mounted) return;
        await syncProfile(data.session?.user ?? null);
      } catch (error) {
        // A paused or temporarily unreachable Supabase project must not leave
        // the entire application stuck on its authentication loading state.
        console.warn("AuthProvider: authentication is unavailable:", error);
        if (!mounted) return;
        setUser(null);
        setProfile(null);
        setLoading(false);
      }
    };

    void loadInitialSession();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      void syncProfile(session?.user ?? null, event === "USER_UPDATED");
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
