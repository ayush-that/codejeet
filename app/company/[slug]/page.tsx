import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCompanyProfile } from "@/lib/pseo-data";
import { getAvailableProblemSlugs } from "@/components/seo/ProblemLink";
import { companyMetadata } from "@/lib/seo";
import { CompanyProfilePage } from "@/components/CompanyProfilePage";

export const dynamicParams = true;

// On demand, same as company filters. Loading every company profile here
// pulled the full question lists into the static build.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const profile = await getCompanyProfile(slug);
  if (!profile) return { title: "Company Not Found" };

  const meta = companyMetadata(profile);

  if (profile.questionCount < 3) {
    return {
      ...meta,
      robots: { index: false, follow: true },
    };
  }

  return meta;
}

export default async function CompanyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [profile, availableSlugs] = await Promise.all([
    getCompanyProfile(slug),
    getAvailableProblemSlugs(),
  ]);
  if (!profile) return notFound();

  return <CompanyProfilePage profile={profile} page={1} availableSlugs={availableSlugs} />;
}
