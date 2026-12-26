"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";

import NavigationMoreIcon from "@/components/NavigationMoreIcon";
import { useDismissibleDisclosure } from "@/lib/brand/useDismissibleDisclosure";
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
  const moreRef = useDismissibleDisclosure();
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
      <details ref={moreRef} key={pathname} className="group relative">
        <summary className={`flex cursor-pointer list-none items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold transition [&::-webkit-details-marker]:hidden ${
          isFreeResources ? "text-[#243a58] hover:bg-blue-50 hover:text-blue-800" : siteNavigationColours
        }`}>
          More <ChevronDown aria-hidden="true" className="h-4 w-4 transition group-open:rotate-180" />
        </summary>
        <div className="absolute right-0 top-full z-[70] mt-2 w-60 rounded-2xl border border-[#d5e2d0] bg-[#fbfdf9] p-2 shadow-[0_12px_32px_rgba(47,70,40,0.16)]">
          {moreLinks.map(({ href, label }) => (
            <Link key={href} href={href} onClick={() => { if (moreRef.current) moreRef.current.open = false; }} aria-current={pathname === href ? "page" : undefined} className="flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-semibold text-[#344c30] transition hover:bg-[#e8f1e3] focus-visible:outline-2 focus-visible:outline-[#628658]">
              <NavigationMoreIcon href={href} />{label}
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
