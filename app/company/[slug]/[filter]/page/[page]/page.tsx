import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCompanyProfile } from "@/lib/pseo-data";
import {
  companyFilterPageCount,
  companyFilterPagePath,
  parseCompanyFilterPage,
} from "@/lib/company-filter-pagination";
import {
  CompanyFilterPage,
  companyFilterMetadata,
  listedCompanyFilterCount,
} from "@/components/CompanyFilterPage";

export const dynamicParams = true;

type PageParams = { slug: string; filter: string; page: string };

export function generateStaticParams() {
  return [];
}

async function resolveCompanyFilterPage(slug: string, filter: string, pageParam: string) {
  const profile = await getCompanyProfile(slug);
  if (!profile) notFound();

  if (pageParam === "1") redirect(companyFilterPagePath(slug, filter, 1));

  const questionCount = await listedCompanyFilterCount(slug, filter);
  if (questionCount === null) notFound();

  const page = parseCompanyFilterPage(pageParam, companyFilterPageCount(questionCount));
  if (page === null) notFound();

  return page;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<PageParams>;
}): Promise<Metadata> {
  const { slug, filter, page: pageParam } = await params;
  const page = await resolveCompanyFilterPage(slug, filter, pageParam);
  return companyFilterMetadata(slug, filter, page);
}

export default async function CompanyFilterPaginatedRoute({
  params,
}: {
  params: Promise<PageParams>;
}) {
  const { slug, filter, page: pageParam } = await params;
  const page = await resolveCompanyFilterPage(slug, filter, pageParam);
  return <CompanyFilterPage slug={slug} filter={filter} page={page} />;
}
