"use client";

import Link from "next/link";
import { Menu } from "lucide-react";

import { useBrandMenu } from "@/components/BrandMenuContext";

export default function MobileSiteHeader() {
  const { isOpen, open } = useBrandMenu();

  return (
    <header className="border-b border-[#c8dbc2] bg-[#e2eedc] px-4 py-2 min-[1400px]:hidden">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        <Link
          href="/"
          className="text-3xl font-extrabold tracking-tight text-blue-700"
          aria-label="Classendo home"
        >
          Classendo
        </Link>
        <button
          type="button"
          onClick={open}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[#c1d6bb] bg-white/80 text-[#285e3c] shadow-sm transition-colors hover:bg-white focus:outline-none focus-visible:ring-4 focus-visible:ring-[#7fa36a]/40"
          aria-label="Open navigation menu"
          aria-expanded={isOpen}
          aria-controls="brand-menu-drawer"
        >
          <Menu size={22} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
