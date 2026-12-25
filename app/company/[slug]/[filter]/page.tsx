import type { Metadata } from "next";
import { CompanyFilterPage, companyFilterMetadata } from "@/components/CompanyFilterPage";

export const dynamicParams = true;

type PageParams = { slug: string; filter: string };

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<PageParams>;
}): Promise<Metadata> {
  const { slug, filter } = await params;
  return companyFilterMetadata(slug, filter, 1);
}

export default async function CompanyFilterRoute({ params }: { params: Promise<PageParams> }) {
  const { slug, filter } = await params;
  return <CompanyFilterPage slug={slug} filter={filter} page={1} />;
}
