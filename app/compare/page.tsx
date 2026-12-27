import type { Metadata } from "next";
import { CompareIndexPage, loadIndexableComparisons } from "@/components/CompareIndexPage";
import { OG_DEFAULTS } from "@/lib/site";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Company Interview Question Comparisons",
  description:
    "Compare LeetCode interview questions across top tech companies. See shared problems, " +
    "difficulty breakdowns, and unique questions side by side.",
  alternates: { canonical: "https://codejeet.com/compare" },
  openGraph: {
    ...OG_DEFAULTS,
    title: "Company Interview Question Comparisons | CodeJeet",
    description: "Side-by-side LeetCode interview question comparisons for top tech companies.",
    type: "website",
    url: "https://codejeet.com/compare",
  },
};

export default async function CompareIndexRoute() {
  const pairs = await loadIndexableComparisons();
  return <CompareIndexPage pairs={pairs} page={1} />;
}
