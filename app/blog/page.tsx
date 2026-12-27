import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { collectionJsonLd } from "@/lib/seo";
import { getBlogIndex } from "@/lib/blog-data";
import { BLOG_PAGE_SIZE } from "@/lib/blog-store";
import { BlogClient } from "./page.client";
import { OG_DEFAULTS } from "@/lib/site";

export const dynamic = "force-static";

export function generateMetadata(): Metadata {
  return {
    title: "Blog - Interview Prep Guides & Tips",
    description:
      "In-depth guides on cracking tech interviews at top companies. " +
      "DSA patterns, problem-solving strategies, and company-specific preparation tips.",
    alternates: { canonical: "https://codejeet.com/blog" },
    openGraph: {
      ...OG_DEFAULTS,
      title: "Blog - Interview Prep Guides & Tips | CodeJeet",
      description:
        "In-depth guides on cracking tech interviews at top companies. DSA patterns and strategies.",
      type: "website",
      url: "https://codejeet.com/blog",
    },
  };
}

export default async function BlogIndexPage() {
  const blogIndex = await getBlogIndex();

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <Breadcrumbs items={[{ name: "Blog", href: "/blog" }]} />

      <header className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Blog</h1>
        <p className="mt-2 text-muted-foreground">
          Interview prep guides, DSA patterns, and tips for cracking tech interviews
        </p>
      </header>

      <BlogClient initialPosts={blogIndex.slice(0, BLOG_PAGE_SIZE)} totalCount={blogIndex.length} />

      <JsonLd
        data={collectionJsonLd({
          name: "CodeJeet Blog",
          description: "Interview prep guides and DSA tips for tech interviews.",
          url: "https://codejeet.com/blog",
          numberOfItems: blogIndex.length,
        })}
      />
    </div>
  );
}
