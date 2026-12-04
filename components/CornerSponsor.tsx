"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { getActiveSponsor } from "@/lib/advertising";

const DISMISSED_KEY = "codejeet-sponsor-dismissed";

// A browser can block site storage outright, and this card renders in the root
// layout, so a storage error must never reach the page as an uncaught error.
function isDismissed() {
  try {
    return window.sessionStorage.getItem(DISMISSED_KEY) !== null;
  } catch {
    return false;
  }
}

function rememberDismissed() {
  try {
    window.sessionStorage.setItem(DISMISSED_KEY, "1");
  } catch {
    // Nothing to remember: the card comes back on the next page load.
  }
}

export function CornerSponsor() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const sponsor = getActiveSponsor("corner-card");

  useEffect(() => {
    if (pathname.startsWith("/advertise")) return;
    if (isDismissed()) return;

    const timer = window.setTimeout(() => setVisible(true), 6000);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (!visible || pathname.startsWith("/advertise")) return null;

  return (
    <aside
      aria-label={sponsor ? `Sponsored by ${sponsor.advertiser}` : "Advertising"}
      className="fixed bottom-4 right-4 z-40 hidden w-[min(20rem,calc(100vw-2rem))] border border-border bg-background/95 p-4 shadow-xl backdrop-blur md:block"
    >
      <button
        type="button"
        aria-label="Dismiss sponsor message"
        onClick={() => {
          rememberDismissed();
          setVisible(false);
        }}
        className="absolute right-2 top-2 px-2 text-lg leading-none text-muted-foreground hover:text-foreground"
      >
        ×
      </button>
      <span className="block pr-5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {sponsor ? `Sponsored · ${sponsor.advertiser}` : "Advertising"}
      </span>
      <div className="mt-2 flex items-start gap-3 pr-3">
        {sponsor?.logoPath && (
          <Image
            src={sponsor.logoPath}
            width={32}
            height={32}
            alt=""
            className="h-8 w-8 object-contain"
          />
        )}
        <p className="text-sm font-semibold leading-snug text-foreground">
          {sponsor?.headline ?? "Build something for developers preparing for interviews?"}
        </p>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {sponsor?.description ?? "Sponsor one clearly labelled space on CodeJeet."}
      </p>
      {sponsor ? (
        <a
          href={sponsor.href}
          target="_blank"
          rel="sponsored noopener noreferrer"
          className="mt-3 inline-block text-xs font-medium underline underline-offset-4"
        >
          Visit {sponsor.advertiser}
        </a>
      ) : (
        <Link
          href="/advertise"
          className="mt-3 inline-block text-xs font-medium underline underline-offset-4"
        >
          See ad packages
        </Link>
      )}
    </aside>
  );
}
