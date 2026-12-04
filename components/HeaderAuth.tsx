"use client";

import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { supabase } from "@/lib/supabase/client";
import { getProfileDisplayName } from "@/lib/auth/profile";
import { useBillingAccess } from "@/lib/billing/useBillingAccess";

export default function HeaderAuth() {
  const { user, profile, loading } = useAuth();
  const { access } = useBillingAccess();
  if (loading) return <div className="w-32" />;
  if (!user) return <div className="flex items-center gap-3"><Link href="/login" className="whitespace-nowrap text-sm font-semibold">Log in</Link><Link href="/signup" className="whitespace-nowrap rounded-full border border-[#285e3c] px-4 py-2 text-sm font-semibold text-[#285e3c] hover:bg-[#edf3e9]">Sign up free</Link></div>;
  const plan = access?.accountPlan === "welcome_trial" ? `Premium trial · ${access.welcomeTrial.daysRemaining}d` : access?.isPremium ? "Premium" : "Free";
  return <div className="flex items-center gap-2">
    {access && !access.isPremium && <Link href="/upgrade" className="whitespace-nowrap rounded-full bg-[#f8edd3] px-3 py-2 text-sm font-semibold text-[#745015]">Upgrade</Link>}
    <details className="group relative"><summary className="max-w-36 cursor-pointer truncate rounded-lg px-2 py-2 text-sm font-semibold text-[#344735] hover:bg-[#edf3e9]">{getProfileDisplayName(profile, user.email)}</summary>
      <div className="absolute right-0 top-full z-[70] w-52 pt-2"><div className="rounded-2xl border border-[#e0e8dc] bg-white p-2 shadow-xl"><p className="px-3 py-2 text-xs font-semibold text-[#60725b]">{plan}</p><Link href="/profile" className="block rounded-xl px-3 py-2.5 text-sm hover:bg-[#edf3e9]">Account</Link>{access?.isAdministrator && <Link href="/admin" className="block rounded-xl px-3 py-2.5 text-sm hover:bg-[#edf3e9]">Administrator Dashboard</Link>}<button type="button" className="w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-[#edf3e9]" onClick={async () => { await supabase.auth.signOut(); window.location.replace("/"); }}>Sign out</button></div></div>
    </details>
  </div>;
}
