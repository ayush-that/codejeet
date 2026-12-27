import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { softwareApplicationJsonLd } from "@/lib/seo";
import { OG_DEFAULTS, OG_TYPE, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import HomeClient from "./page.client";

export const metadata: Metadata = {
  title: `${SITE_NAME} - Company-wise LeetCode Interview Questions`,
  description: SITE_DESCRIPTION,
  alternates: { canonical: SITE_URL },
  openGraph: {
    title: `${SITE_NAME} - Company-wise LeetCode Interview Questions`,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    type: OG_TYPE,
    ...OG_DEFAULTS,
  },
};

export default function Home() {
  return (
    <>
      <HomeClient />
      <JsonLd data={softwareApplicationJsonLd()} />
    </>
  );
}
