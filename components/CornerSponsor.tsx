"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { SponsorLink } from "@/components/SponsorLink";
import { FALLBACK_SPONSOR } from "@/lib/advertising";
import { useSponsor } from "@/lib/use-sponsor";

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
  const sponsor = useSponsor("corner-card");

  useEffect(() => {
    if (pathname.startsWith("/advertise")) return;
    if (isDismissed()) return;

    const timer = window.setTimeout(() => setVisible(true), 6000);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (!visible || pathname.startsWith("/advertise")) return null;

  return (
    <aside
      aria-label={`Sponsored by ${sponsor.advertiser}`}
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
        Sponsored · {sponsor.advertiser}
      </span>
      <div className="mt-2 flex items-start gap-3 pr-3">
        {sponsor === FALLBACK_SPONSOR && (
          // Sponsor logos are small SVGs, so next/image only added client runtime without optimization.
          // oxlint-disable-next-line nextjs/no-img-element
          <img
            src={FALLBACK_SPONSOR.logoPath}
            width={32}
            height={32}
            alt=""
            decoding="async"
            loading="lazy"
            className="h-8 w-8 object-contain"
          />
        )}
        <p className="text-sm font-semibold leading-snug text-foreground">{sponsor.headline}</p>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{sponsor.description}</p>
      <SponsorLink
        sponsor={sponsor}
        placement="corner-card"
        className="mt-3 inline-block text-xs font-medium underline underline-offset-4"
      >
        Visit {sponsor.advertiser}
      </SponsorLink>
    </aside>
  );
}
