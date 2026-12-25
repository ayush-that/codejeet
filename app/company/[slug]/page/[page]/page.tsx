import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getAllCompanyProfiles, getCompanyProfile } from "@/lib/pseo-data";
import { companyMetadata } from "@/lib/seo";
import { companyPageCount, parseCompanyPage } from "@/lib/company-pagination";
import { CompanyProfilePage } from "@/components/CompanyProfilePage";

export const dynamicParams = true;

type PageParams = { slug: string; page: string };

export async function generateStaticParams() {
  const profiles = await getAllCompanyProfiles();
  return Object.values(profiles).flatMap((profile) => {
    const extraPages = companyPageCount(profile.questionCount) - 1;
    return Array.from({ length: extraPages }, (_, index) => ({
      slug: profile.slug,
      page: String(index + 2),
    }));
  });
}

async function resolveCompanyPage(slug: string, pageParam: string) {
  const profile = await getCompanyProfile(slug);
  if (!profile) return notFound();

  if (pageParam === "1") redirect(`/company/${slug}`);

  const page = parseCompanyPage(pageParam, companyPageCount(profile.questionCount));
  if (page === null) return notFound();

  return { profile, page };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<PageParams>;
}): Promise<Metadata> {
  const { slug, page: pageParam } = await params;
  const { profile, page } = await resolveCompanyPage(slug, pageParam);
  return companyMetadata(profile, page);
}

export default async function CompanyPaginatedPage({ params }: { params: Promise<PageParams> }) {
  const { slug, page: pageParam } = await params;
  const { profile, page } = await resolveCompanyPage(slug, pageParam);

  return <CompanyProfilePage profile={profile} page={page} />;
}
