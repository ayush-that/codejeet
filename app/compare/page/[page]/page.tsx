import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CompareIndexPage, loadIndexableComparisons } from "@/components/CompareIndexPage";
import { comparePageCount, comparePagePath, parseComparePage } from "@/lib/compare-pagination";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const dynamicParams = true;

type PageParams = { page: string };

const description =
  "Compare LeetCode interview questions across top tech companies. See shared problems, " +
  "difficulty breakdowns, and unique questions side by side.";

async function resolveComparePage(pageParam: string) {
  const pairs = await loadIndexableComparisons();
  if (pageParam === "1") redirect(comparePagePath(1));

  const page = parseComparePage(pageParam, comparePageCount(pairs.length));
  if (page === null) notFound();

  return { pairs, page };
}

export async function generateStaticParams() {
  const pairs = await loadIndexableComparisons();
  const extraPages = comparePageCount(pairs.length) - 1;
  return Array.from({ length: Math.max(0, extraPages) }, (_, index) => ({
    page: String(index + 2),
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<PageParams>;
}): Promise<Metadata> {
  const { page: pageParam } = await params;
  const { page } = await resolveComparePage(pageParam);
  const url = `${SITE_URL}${comparePagePath(page)}`;
  const title = `Company Interview Question Comparisons - Page ${page}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description: "Side-by-side LeetCode interview question comparisons for top tech companies.",
      type: "website",
      url,
    },
  };
}

export default async function ComparePaginatedPage({ params }: { params: Promise<PageParams> }) {
  const { page: pageParam } = await params;
  const { pairs, page } = await resolveComparePage(pageParam);
  return <CompareIndexPage pairs={pairs} page={page} />;
}
