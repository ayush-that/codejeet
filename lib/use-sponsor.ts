"use client";

import { useEffect, useState } from "react";
import { FALLBACK_SPONSOR, type AdPlacement, type LiveSponsors } from "@/lib/advertising";

let request: Promise<LiveSponsors> | undefined;

function loadSponsors() {
  request ??= fetch("/api/ads")
    .then((res) => (res.ok ? res.json() : {}))
    .catch(() => ({}));
  return request;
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
