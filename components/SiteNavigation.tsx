"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";

import { useBillingAccess } from "@/lib/billing/useBillingAccess";
import {
  freeResourcesPath,
  isFreeResourcesRoute,
  moreLinks,
  navigationLinks,
} from "@/lib/brand/home-navigation";
import styles from "./home-navigation.module.css";

const siteNavigationColours = "text-[#41503f] hover:bg-[#edf3e9] hover:text-[#35512d]";

export default function SiteNavigation() {
  const pathname = usePathname();
  const isFreeResources = isFreeResourcesRoute(pathname);
  const { access } = useBillingAccess();
  const hasPaidPremium = access?.premiumAccessSource === "stripe";
  const linkColours = isFreeResources ? "text-[#203957] hover:bg-blue-50" : siteNavigationColours;

  return (
    <nav aria-label="Main navigation" className="hidden items-center gap-1 xl:gap-2 lg:flex">
      {navigationLinks.map(({ href, label }) => {
        const isExactPage = pathname === href;
        const isLibraryLocation = href === freeResourcesPath && isFreeResources;
        return (
          <Link
            key={href}
            href={href}
            aria-current={isExactPage ? "page" : isLibraryLocation ? "location" : undefined}
            className={`whitespace-nowrap rounded-lg px-2 py-2 text-sm xl:px-3 ${
              isLibraryLocation
                ? "font-semibold text-[#102b58] hover:bg-blue-50"
                : `font-medium ${linkColours}`
            }`}
          >
            {label}
          </Link>
        );
      })}
      <details key={pathname} className="group relative">
        <summary className={`flex cursor-pointer list-none items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold transition [&::-webkit-details-marker]:hidden ${
          isFreeResources ? "text-[#243a58] hover:bg-blue-50 hover:text-blue-800" : siteNavigationColours
        }`}>
          More <ChevronDown aria-hidden="true" className="h-4 w-4 transition group-open:rotate-180" />
        </summary>
        <div className="absolute right-0 top-full z-[70] w-56 rounded-2xl border border-[#dfe7da] bg-white p-2 shadow-[0_18px_42px_rgba(54,64,46,0.16)]">
          {moreLinks.map(({ href, label }) => (
            <Link key={href} href={href} className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-[#344133] hover:bg-[#f2f7ef]">
              {label}
            </Link>
          ))}
        </div>
      </details>
      <Link
        href={hasPaidPremium ? "/profile" : "/upgrade"}
        className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold xl:px-4 ${hasPaidPremium ? linkColours : styles.pricing}`}
      >
        {hasPaidPremium ? "Account" : "Pricing"}
      </Link>
    </nav>
  );
}
