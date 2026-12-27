import type { MetadataRoute } from "next";
import { dedupeSitemapEntries } from "@/lib/sitemap/dedupe";
import { SITEMAP_ENTRIES } from "@/lib/sitemap/generated";
import { STATIC_TRUST_PAGES, TRUST_PAGES_LAST_MODIFIED } from "@/lib/sitemap/static-pages";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

const TRUST_PAGE_PATHS = new Set(STATIC_TRUST_PAGES.map((entry) => entry.path));

export default function sitemap(): MetadataRoute.Sitemap {
  const entries = dedupeSitemapEntries(SITEMAP_ENTRIES);
  const seen = new Set(entries.map((entry) => entry.path));
  const extras = STATIC_TRUST_PAGES.filter((entry) => !seen.has(entry.path));
  return [
    ...entries.map((entry) => ({
      url: `${SITE_URL}${entry.path}`,
      // Only the trust pages have a date we can stand behind.
      lastModified: TRUST_PAGE_PATHS.has(entry.path) ? TRUST_PAGES_LAST_MODIFIED : undefined,
      changeFrequency: entry.changeFrequency,
      priority: entry.priority,
    })),
    ...extras.map((entry) => ({
      url: `${SITE_URL}${entry.path}`,
      lastModified: TRUST_PAGES_LAST_MODIFIED,
      changeFrequency: entry.changeFrequency,
      priority: entry.priority,
    })),
  ];
}
