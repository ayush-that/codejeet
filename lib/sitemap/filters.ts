import { currentComparePair } from "../company-aliases";
import { comparePairFromBlogSlug } from "../compare";

/**
 * A comparison post is left out because it canonicalises to its /compare page.
 * Given the indexable pairs, a post whose pair is not among them stays in.
 */
export function shouldIncludeInSitemap(path: string, comparePairs?: ReadonlySet<string>): boolean {
  if (path === "/system-design") return false;
  const pair = path.startsWith("/blog/") ? comparePairFromBlogSlug(path.slice(6)) : null;
  if (pair && (comparePairs?.has(currentComparePair(pair)) ?? true)) return false;
  if (/^\/company\/[^/]+\/[^/]+$/.test(path)) return false;
  return true;
}

export function classifySitemapPath(urlPath: string): string {
  if (urlPath.startsWith("/company/")) return "company";
  if (urlPath.startsWith("/problem/")) return "problem";
  if (urlPath.startsWith("/topic/")) return "topic";
  if (urlPath.startsWith("/blog")) return "blog";
  if (urlPath.startsWith("/compare/")) return "compare";
  if (urlPath.startsWith("/system-design/")) return "system-design";
  if (
    urlPath === "/" ||
    urlPath === "/dashboard" ||
    urlPath === "/companies" ||
    urlPath === "/blog" ||
    urlPath.startsWith("/difficulty/") ||
    urlPath === "/system-design" ||
    urlPath === "/about" ||
    urlPath === "/contact" ||
    urlPath === "/privacy" ||
    urlPath === "/developers"
  ) {
    return "static";
  }
  return "other";
}
