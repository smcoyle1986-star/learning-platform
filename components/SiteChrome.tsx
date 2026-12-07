"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export default function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 4);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  // A game owns its whole page, including the top control bar. Rendering the
  // regular site header here would place it above the game's fixed controls.
  if ((pathname.startsWith("/games/") && !["/games/topics", "/games/custom"].includes(pathname))) return null;

  return <div data-site-header className={`sticky top-0 z-[110] transition-shadow duration-200 ${scrolled ? "shadow-[0_5px_18px_rgba(38,67,43,0.13)]" : ""}`}>{children}</div>;
}
