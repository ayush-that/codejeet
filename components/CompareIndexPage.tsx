import Link from "next/link";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { isCompareIndexable } from "@/lib/compare";
import {
  COMPARE_PAIRS_PER_PAGE,
  comparePageCount,
  comparePagePath,
  comparePairsForPage,
} from "@/lib/compare-pagination";
import { getComparisonIndex, type ComparisonIndexEntry } from "@/lib/pseo-data";
import { collectionJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

const paginationControlClass =
  "inline-flex h-8 items-center justify-center whitespace-nowrap rounded-[2px] border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors";
const paginationLinkClass = `${paginationControlClass} hover:border-foreground/40 hover:bg-accent`;

export function normalizeIndexableComparisons(
  entries: readonly ComparisonIndexEntry[]
): ComparisonIndexEntry[] {
  let sorted = true;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!isCompareIndexable(entry.sharedCount)) {
      sorted = false;
      break;
    }
    const prev = entries[i - 1];
    if (
      prev &&
      (prev.sharedCount < entry.sharedCount ||
        (prev.sharedCount === entry.sharedCount && prev.pair.localeCompare(entry.pair) > 0))
    ) {
      sorted = false;
      break;
    }
  }
  if (sorted) return entries as ComparisonIndexEntry[];
  return entries
    .filter((entry) => isCompareIndexable(entry.sharedCount))
    .sort((a, b) => b.sharedCount - a.sharedCount || a.pair.localeCompare(b.pair));
}

export async function loadIndexableComparisons(): Promise<ComparisonIndexEntry[]> {
  return normalizeIndexableComparisons(await getComparisonIndex());
}

export function CompareIndexPage({
  pairs,
  page,
}: {
  pairs: readonly ComparisonIndexEntry[];
  page: number;
}) {
  const total = pairs.length;
  const pageCount = comparePageCount(total);
  const visible = comparePairsForPage(pairs, page);
  const pagePath = comparePagePath(page);
  const firstPair = total === 0 ? 0 : (page - 1) * COMPARE_PAIRS_PER_PAGE + 1;
  const lastPair = firstPair + visible.length - 1;

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <Breadcrumbs
        items={[
          { name: "Compare", href: "/compare" },
          ...(page > 1 ? [{ name: `Page ${page}`, href: pagePath }] : []),
        ]}
      />

      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Company Interview Comparisons
        </h1>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          Compare LeetCode question banks across {total.toLocaleString()} company pairs. Each page
          shows shared problems, difficulty mix, overlapping topics, and company-specific questions
          to focus your interview prep.
        </p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visible.map((pair) => (
          <Link
            key={pair.pair}
            href={`/compare/${pair.pair}`}
            prefetch={false}
            className="group block rounded-lg border bg-card p-4 transition-colors hover:bg-accent"
          >
            <h2 className="font-semibold text-card-foreground group-hover:text-accent-foreground">
              {pair.companyA.displayName} vs {pair.companyB.displayName}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {pair.sharedCount.toLocaleString()} shared · {pair.uniqueToACount.toLocaleString()}{" "}
              unique to {pair.companyA.displayName} · {pair.uniqueToBCount.toLocaleString()} unique
              to {pair.companyB.displayName}
            </p>
          </Link>
        ))}
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        {pageCount > 1
          ? `Showing ${firstPair}-${lastPair} of ${total.toLocaleString()} company pairs`
          : `Showing ${visible.length} of ${total.toLocaleString()} company pairs`}
      </p>
      {pageCount > 1 && (
        <nav className="mt-4 flex items-center justify-center gap-4" aria-label="Comparison pages">
          {page > 1 ? (
            <Link href={comparePagePath(page - 1)} className={paginationLinkClass}>
              Previous
            </Link>
          ) : (
            <span className={`${paginationControlClass} opacity-50`} aria-hidden="true">
              Previous
            </span>
          )}
          <span className="text-sm text-muted-foreground">
            Page {page} of {pageCount}
          </span>
          {page < pageCount ? (
            <Link href={comparePagePath(page + 1)} className={paginationLinkClass}>
              Next
            </Link>
          ) : (
            <span className={`${paginationControlClass} opacity-50`} aria-hidden="true">
              Next
            </span>
          )}
        </nav>
      )}

      <JsonLd
        data={collectionJsonLd({
          name: "Company Interview Question Comparisons",
          description:
            "Side-by-side LeetCode interview question comparisons for top tech companies.",
          url: `${SITE_URL}${pagePath}`,
          numberOfItems: total,
        })}
      />
    </div>
  );
}
