"use client";

import Link from "next/link";
import {
  BookOpen,
  Boxes,
  FileEdit,
  FileText,
  Gamepad2,
  Image as ImageIcon,
  LayoutDashboard,
  Printer,
  Sparkles,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

import { openBillingPortal, startPremiumCheckout } from "@/lib/billing/client";
import { useBillingAccess } from "@/lib/billing/useBillingAccess";
import { useAuth } from "@/components/AuthProvider";
import { PAGE_CONTENT } from "@/lib/seo/page-content";
import { trackAnalyticsEvent } from "@/lib/analytics/client";

type PublicStripePrice = {
  id: string;
  currency: string;
  unitAmount: number | null;
  interval: string | null;
  intervalCount: number | null;
};

type PublicPricing = { monthly: PublicStripePrice; yearly: PublicStripePrice };

// Public amounts from Classendo's live pricing endpoint. Used as a display-only
// fallback for Preview, where the isolated staging project has no Stripe key.
const DISPLAY_PRICE_FALLBACK: PublicPricing = {
  monthly: { id: "display-monthly", currency: "usd", unitAmount: 499, interval: "month", intervalCount: 1 },
  yearly: { id: "display-yearly", currency: "usd", unitAmount: 4499, interval: "year", intervalCount: 1 },
};

const premiumBenefits: Array<{ icon: LucideIcon; title: string; description: string }> = [
  {
    icon: Gamepad2,
    title: "Use your own words in every game",
    description: "Turn your lesson cards into any Classendo classroom game, whenever you need them.",
  },
  {
    icon: BookOpen,
    title: "Save unlimited lessons",
    description: "Keep every lesson set ready to reopen, edit and teach again.",
  },
  {
    icon: FileEdit,
    title: "Create every worksheet",
    description: "Use all worksheet types and the full set of worksheet builder controls.",
  },
  {
    icon: Printer,
    title: "More printable options",
    description: "Choose from advanced print layouts for the way you teach.",
  },
  {
    icon: ImageIcon,
    title: "Choose more image variations",
    description: "Find the picture that best suits the words and learners in your lesson.",
  },
  {
    icon: Boxes,
    title: "Build with your own content",
    description: "Upload your own images and make custom flashcards with Creator.",
  },
  {
    icon: UsersRound,
    title: "Share and discover in Community",
    description: "Browse, reuse and share teacher-created lessons and worksheets.",
  },
  {
    icon: FileText,
    title: "Edit every Word resource",
    description: "Download editable Word versions across the spelling and writing programmes.",
  },
  {
    icon: LayoutDashboard,
    title: "Keep classes on track with My Classes",
    description: "Set spelling and writing levels for each class, mark weeks as taught and find the next pack.",
  },
];

function formatPrice(price: PublicStripePrice) {
  if (price.unitAmount == null) return null;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: price.currency.toUpperCase(),
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(price.unitAmount / 100);
}

function UpgradePageContent() {
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { access, loading } = useBillingAccess();
  const [prices, setPrices] = useState<PublicPricing>(DISPLAY_PRICE_FALLBACK);
  const cancellationReturnTracked = useRef(false);
  const checkoutStatus = searchParams?.get("checkout");

  useEffect(() => {
    if (checkoutStatus !== "cancelled" || cancellationReturnTracked.current) return;
    cancellationReturnTracked.current = true;

    try {
      const stored = window.sessionStorage.getItem("classendo-premium-checkout");
      if (!stored) return;
      const checkout = JSON.parse(stored) as { sessionId?: unknown; plan?: unknown };
      if (typeof checkout.sessionId !== "string" || !/^cs_[A-Za-z0-9]{10,100}$/.test(checkout.sessionId)) return;
      if (checkout.plan !== "monthly" && checkout.plan !== "yearly") return;
      const planLabel = checkout.plan === "yearly" ? "Yearly Premium" : "Monthly Premium";
      void trackAnalyticsEvent({
        eventType: "premium_checkout_cancelled_returned",
        itemKey: `session:${checkout.sessionId}`,
        itemLabel: planLabel,
        category: "checkout",
      }).finally(() => {
        try {
          window.sessionStorage.removeItem("classendo-premium-checkout");
        } catch {
          // Storage cleanup is best effort.
        }
      });
    } catch {
      // A failed storage read should not affect the cancellation page.
    }
  }, [checkoutStatus]);

  useEffect(() => {
    let mounted = true;
    const loadPrices = async () => {
      try {
        const response = await fetch("/api/stripe/pricing", { cache: "no-store" });
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload || !mounted) return;
        if (payload.monthly?.unitAmount == null || payload.yearly?.unitAmount == null) return;
        setPrices(payload as PublicPricing);
      } catch {
        // Keep the public display amounts when the isolated Preview project has
        // no Stripe secret. Checkout continues to use the authenticated API.
      }
    };
    void loadPrices();
    return () => { mounted = false; };
  }, []);

  const monthlyPrice = formatPrice(prices.monthly) ?? "$4.99";
  const yearlyPrice = formatPrice(prices.yearly) ?? "$44.99";
  const yearlySavings = useMemo(() => {
    const monthly = prices.monthly.unitAmount;
    const yearly = prices.yearly.unitAmount;
    if (monthly == null || yearly == null || prices.monthly.currency !== prices.yearly.currency) return null;
    const annualMonthlyCost = monthly * 12;
    const amount = annualMonthlyCost - yearly;
    if (amount <= 0) return null;
    const formatted = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: prices.yearly.currency.toUpperCase(),
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount / 100);
    return { amount: formatted, percent: Math.round((amount / annualMonthlyCost) * 100) };
  }, [prices]);

  const currentPremium = Boolean(access?.isPremium && access.premiumAccessSource !== "welcome_trial");
  const stripeSubscriber = access?.premiumAccessSource === "stripe";
  const startPlan = (plan: "monthly" | "yearly") => {
    if (stripeSubscriber) return void openBillingPortal();
    if (currentPremium) return;
    return void startPremiumCheckout(plan);
  };

  return (
    <main className="min-h-screen bg-[#f7f6f2] px-4 py-8 text-[#2f3a2f] sm:px-6 sm:py-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#efd8a7] bg-[#fff8e9] px-4 py-2 text-sm font-semibold text-[#8b5a17]"><Sparkles size={16} /> Classendo Premium</div>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">Unlock more ways to teach</h1>
          <p className="mt-4 text-base leading-8 text-[#5c665c]">{PAGE_CONTENT.upgrade.description}</p>
        </header>

        {checkoutStatus === "success" ? <div className="mb-6 rounded-2xl border border-[#dbe3d1] bg-[#f7faf4] px-5 py-4 text-sm text-[#47613a]">Checkout completed. Your subscription is syncing now.</div> : null}
        {checkoutStatus === "cancelled" ? <div className="mb-6 rounded-2xl border border-[#eadfc6] bg-[#fffaf1] px-5 py-4 text-sm text-[#7f6842]">Checkout was cancelled. Your free plan is still active.</div> : null}
        {currentPremium ? <div className="mb-6 rounded-2xl border border-[#dbe3d1] bg-[#f3f7f0] px-5 py-4 text-sm font-medium text-[#47613a]">Your account already has Premium. Use either button to manage your subscription.</div> : null}

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(20rem,1fr)] lg:gap-10">
          <section aria-labelledby="premium-benefits-title" className="order-2 lg:order-1 lg:col-start-1 lg:row-start-1">
            <div className="rounded-[1.75rem] border border-[#e2e6da] bg-white p-5 shadow-sm sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#6d8160]">More for your classroom</p>
              <h2 id="premium-benefits-title" className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Everything included with Premium</h2>
              <p className="mt-3 text-sm leading-6 text-[#5c665c]">Premium includes all Free account benefits: Classendo’s core teaching tools, unlimited free-resource downloads, favourites, download history and weekly resource progress.</p>

              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {premiumBenefits.map(({ icon: Icon, title, description }) => (
                  <li key={title} className="flex gap-3 rounded-2xl border border-[#e5eadf] bg-[#fbfcf9] p-4">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eaf1e6] text-[#537153]"><Icon size={20} aria-hidden="true" /></span>
                    <div><h3 className="font-semibold leading-5">{title}</h3><p className="mt-1 text-sm leading-5 text-[#657064]">{description}</p></div>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <aside aria-label="Choose a Premium subscription" className="order-1 space-y-4 lg:order-2 lg:col-start-2 lg:row-start-1 premium-pricing-sticky">
            <article className="rounded-[1.5rem] border border-[#dfe5d8] bg-white p-5 shadow-sm sm:p-6">
              <div className="text-xs font-bold uppercase tracking-[0.18em] text-[#6d8160]">Monthly</div>
              <h2 className="mt-2 text-xl font-bold">Premium Monthly</h2>
              <p className="mt-3 flex flex-wrap items-baseline gap-x-2"><span className="text-4xl font-black tracking-tight">{monthlyPrice}</span><span className="text-sm text-[#6b756b]">per month · USD</span></p>
              <p className="mt-2 text-sm leading-5 text-[#667066]">Billed monthly. Renews each month until cancelled. Applicable taxes are added at checkout where required.</p>
              {authLoading || loading ? <button type="button" disabled className="btn btn-primary mt-4 w-full px-4 py-3 opacity-60">Loading account…</button> : user ? <button type="button" disabled={currentPremium && !stripeSubscriber} onClick={() => startPlan("monthly")} className="btn btn-primary mt-4 w-full px-4 py-3 disabled:opacity-60">{currentPremium ? stripeSubscriber ? "Manage subscription" : "Premium active" : "Start Monthly Plan"}</button> : <Link href="/signup?next=%2Fupgrade" className="btn btn-primary mt-4 block w-full px-4 py-3 text-center">Start free trial</Link>}
            </article>

            <article className="rounded-[1.5rem] border border-[#efd8a7] bg-[linear-gradient(180deg,#fffaf0,white)] p-5 shadow-[0_14px_30px_rgba(191,132,44,0.10)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2"><div className="text-xs font-bold uppercase tracking-[0.18em] text-[#8b5a17]">Yearly</div><span className="inline-flex items-center gap-1 rounded-full border border-[#efc88d] bg-[#fff0cf] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8b5a17]"><Sparkles size={12} /> Best value</span></div>
              <h2 className="mt-2 text-xl font-bold">Premium Yearly</h2>
              <p className="mt-3 flex flex-wrap items-baseline gap-x-2"><span className="text-4xl font-black tracking-tight">{yearlyPrice}</span><span className="text-sm text-[#6b756b]">per year · USD</span></p>
              {yearlySavings ? <p className="mt-2 text-sm font-semibold text-[#8b5a17]">Save {yearlySavings.amount} a year ({yearlySavings.percent}%) compared with monthly billing.</p> : null}
              <p className="mt-2 text-sm leading-5 text-[#667066]">Billed yearly. Renews each year until cancelled. Applicable taxes are added at checkout where required.</p>
              {authLoading || loading ? <button type="button" disabled className="btn btn-primary mt-4 w-full px-4 py-3 opacity-60">Loading account…</button> : user ? <button type="button" disabled={currentPremium && !stripeSubscriber} onClick={() => startPlan("yearly")} className="btn btn-primary mt-4 w-full px-4 py-3 disabled:opacity-60">{currentPremium ? stripeSubscriber ? "Manage subscription" : "Premium active" : "Start Yearly Plan"}</button> : <Link href="/signup?next=%2Fupgrade" className="btn btn-primary mt-4 block w-full px-4 py-3 text-center">Start free trial</Link>}
            </article>

            <div className="rounded-2xl border border-[#dce4d5] bg-[#f3f7f0] p-4 text-xs leading-5 text-[#566056]">
              <p>Prices are shown in US dollars. Stripe may display the local equivalent at checkout. By continuing, you authorise recurring charges at the displayed price and interval until you cancel. Cancel from Manage Billing before renewal. Applicable taxes, including VAT, are added at checkout where required.</p>
              <p className="mt-2">Eligible first-subscription refunds may be requested within 14 days. See our <Link href="/legal/terms" className="font-semibold underline underline-offset-2">Terms</Link>, <Link href="/legal/refunds" className="font-semibold underline underline-offset-2">Refund Policy</Link> and <Link href="/legal/privacy" className="font-semibold underline underline-offset-2">Privacy Notice</Link>.</p>
              {!user && <p className="mt-2">Create a free account to start your 14-day Premium welcome trial. No payment details are needed to begin.</p>}
              {user && access?.premiumAccessSource === "welcome_trial" && <p className="mt-2">Your 14-day Premium welcome trial is active. Choose a plan when you are ready to continue.</p>}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

export default function UpgradePage() {
  return (
    <Suspense fallback={<p className="p-10">Loading…</p>}>
      <UpgradePageContent />
    </Suspense>
  );
}
