"use client";

import { useEffect, useState } from "react";
import { FALLBACK_SPONSOR, type AdPlacement, type LiveSponsors } from "@/lib/advertising";

const MAX_AGE_MS = 60_000;
let request: { at: number; sponsors: Promise<LiveSponsors> } | undefined;

// Shared by every slot on the page and refreshed on mounts after MAX_AGE_MS, so
// client navigation picks up ads that started or ended. A failure is retried.
function loadSponsors() {
  if (!request || Date.now() - request.at > MAX_AGE_MS) {
    const current = {
      at: Date.now(),
      sponsors: fetch("/api/ads")
        .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
        .catch(() => {
          if (request === current) request = undefined;
          return {};
        }),
    };
    request = current;
  }
  return request.sponsors;
}

// Renders the fallback first, then swaps in a paid ad if one is running.
export function useSponsor(placement: AdPlacement) {
  const [sponsors, setSponsors] = useState<LiveSponsors>({});

  useEffect(() => {
    let active = true;
    loadSponsors().then((loaded) => active && setSponsors(loaded));
    return () => {
      active = false;
    };
  }, []);

  return sponsors[placement] ?? FALLBACK_SPONSOR;
}
