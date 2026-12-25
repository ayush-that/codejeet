import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllCompanyProfiles, getCompanyProfile } from "@/lib/pseo-data";
import { companyMetadata } from "@/lib/seo";
import { CompanyProfilePage } from "@/components/CompanyProfilePage";

export const dynamicParams = true;

export async function generateStaticParams() {
  const profiles = await getAllCompanyProfiles();
  return Object.keys(profiles).map((slug) => ({ slug }));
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
  const profile = await getCompanyProfile(slug);
  if (!profile) return notFound();

  return <CompanyProfilePage profile={profile} page={1} />;
}
