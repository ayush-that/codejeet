/**
 * Company slugs we used to publish that upstream has since renamed.
 *
 * Each key is an old slug whose CSV has been removed from data/companies; the
 * value is the slug that replaced it. Old URLs are redirected to the current
 * one in proxy.ts, so nothing that was indexed starts returning 404.
 *
 * Add an entry here when a company folder is renamed upstream and the old CSV
 * is dropped, then delete the old CSV.
 */
export const COMPANY_ALIASES: Record<string, string> = {
  "aqr-capital-management-llc": "aqr-capital-management",
  airbus: "airbus-se",
  citi: "citigroup",
  "cruise-automation": "cruise",
  edelweiss: "edelweiss-group",
  "kla-tencor": "kla",
  lendingkart: "lendingkart-technologies",
  lowe: "lowe-s",
  pure: "pure-storage",
  snapchat: "snap",
  "tower-research": "tower-research-capital",
  veeva: "veeva-systems",
  virtu: "virtu-financial",
  wissen: "wissen-technology",
};

const COMPANY_PATH = /^\/company\/([^/]+)(\/[^/]*)?$/;
const COMPARE_PATH = /^\/compare\/([^/]+)$/;

/**
 * Reads an alias without falling through to Object.prototype. A bare lookup
 * would accept inherited names such as "constructor" or "toString" and build a
 * redirect out of a function body.
 */
function aliasFor(slug: string): string | undefined {
  return Object.hasOwn(COMPANY_ALIASES, slug) ? COMPANY_ALIASES[slug] : undefined;
}

/** The pair slug under today's company names, in the canonical order. */
export function currentComparePair(pair: string): string {
  const sides = pair.split("-vs-").map((side) => aliasFor(side) ?? side);
  return sides.toSorted().join("-vs-");
}

/**
 * Returns the path an old company URL should permanently redirect to, or null
 * when the path is already current.
 */
export function resolveLegacyPath(pathname: string): string | null {
  const company = COMPANY_PATH.exec(pathname);
  if (company) {
    const canonical = aliasFor(company[1]);
    if (!canonical) return null;

    // The social image keeps its own path. Every other sub-path is a topic,
    // difficulty or problem filter, and the renamed company may not have that
    // filter page, so those fold into the company page instead of risking a 404.
    return company[2] === "/opengraph-image"
      ? `/company/${canonical}/opengraph-image`
      : `/company/${canonical}`;
  }

  const compare = COMPARE_PATH.exec(pathname);
  if (compare) {
    const sides = compare[1].split("-vs-");
    if (sides.length !== 2) return null;

    const renamed = sides.map((side) => aliasFor(side)).filter(Boolean);
    if (renamed.length === 0) return null;

    // A renamed company has no guaranteed counterpart pair in the comparison
    // index, so land on the company page rather than a pair that may not exist.
    return `/company/${renamed[0]}`;
  }

  return null;
}
