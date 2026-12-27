import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDifficultyProfile } from "@/lib/pseo-data";
import { collectionJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { ProblemLink, getAvailableProblemSlugs } from "@/components/seo/ProblemLink";
import { DifficultyBadge } from "@/components/ui/difficulty-badge";
import { OG_DEFAULTS } from "@/lib/site";

// Prerender known levels; SSR on cache-miss on demand (runtime-safe data).
export const dynamicParams = true;

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type Level = "easy" | "medium" | "hard";

const VALID_LEVELS: Level[] = ["easy", "medium", "hard"];

/* ------------------------------------------------------------------ */
/*  Static params                                                      */
/* ------------------------------------------------------------------ */

export function generateStaticParams() {
  return VALID_LEVELS.map((level) => ({ level }));
}

/* ------------------------------------------------------------------ */
/*  Metadata                                                           */
/* ------------------------------------------------------------------ */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ level: string }>;
}): Promise<Metadata> {
  const { level } = await params;
  if (!VALID_LEVELS.includes(level as Level)) return { title: "Not Found" };

  const label = level.charAt(0).toUpperCase() + level.slice(1);
  return {
    title: `${label} LeetCode Questions`,
    description:
      `Browse all ${label.toLowerCase()} difficulty LeetCode interview questions. ` +
      `Sorted by company popularity. Filter and practice for your next tech interview.`,
    alternates: { canonical: `https://codejeet.com/difficulty/${level}` },
    openGraph: {
      ...OG_DEFAULTS,
      title: `${label} LeetCode Questions | CodeJeet`,
      description: `Browse all ${label.toLowerCase()} difficulty LeetCode problems sorted by company frequency.`,
      type: "website",
      url: `https://codejeet.com/difficulty/${level}`,
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default async function DifficultyPage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  if (!VALID_LEVELS.includes(level as Level)) return notFound();

  const typedLevel = level as Level;
  const label = level.charAt(0).toUpperCase() + level.slice(1);
  const [profile, availableSlugs] = await Promise.all([
    getDifficultyProfile(typedLevel),
    getAvailableProblemSlugs(),
  ]);
  if (!profile) return notFound();

  const { totalQuestions, topCompanies, questions } = profile;

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Breadcrumbs */}
      <Breadcrumbs
        items={[
          { name: "Difficulty", href: "/dashboard" },
          { name: label, href: `/difficulty/${level}` },
        ]}
      />

      {/* Header */}
      <header className="mb-8">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {label} LeetCode Questions
          </h1>
          <DifficultyBadge difficulty={label as "Easy" | "Medium" | "Hard"} />
        </div>
        <p className="mt-2 text-muted-foreground">
          {totalQuestions.toLocaleString()} unique {totalQuestions === 1 ? "question" : "questions"}{" "}
          sorted by company popularity
        </p>
      </header>

      {/* Top Companies */}
      {topCompanies.length > 0 && (
        <section className="mb-8" aria-label="Top companies">
          <h2 className="text-lg font-semibold mb-4">Top Companies</h2>
          <div className="flex flex-wrap gap-2">
            {topCompanies.map((company) => (
              <Link
                key={company.slug}
                href={`/company/${company.slug}`}
                prefetch={false}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                {company.name}
                <span className="text-muted-foreground">({company.count})</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Questions Table */}
      <section aria-label="Questions">
        <h2 className="text-lg font-semibold mb-4">Questions</h2>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-muted-foreground">
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Acceptance</th>
                <th className="px-4 py-3 font-medium">Companies</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((q, i) => (
                <tr
                  key={q.slug}
                  className={`border-b transition-colors hover:bg-muted/30 ${
                    i % 2 === 0 ? "" : "bg-muted/10"
                  }`}
                >
                  <td className="px-4 py-3">
                    <ProblemLink
                      slug={q.slug}
                      availableSlugs={availableSlugs}
                      className="font-medium text-foreground hover:underline"
                    >
                      {q.title}
                    </ProblemLink>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">
                    {q.acceptance}
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-muted-foreground">{q.companyCount}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Showing {questions.length.toLocaleString()} of {totalQuestions.toLocaleString()} questions
        </p>
      </section>

      {/* JSON-LD */}
      <JsonLd
        data={collectionJsonLd({
          name: `${label} LeetCode Questions`,
          description: `Browse ${totalQuestions} ${label.toLowerCase()} difficulty LeetCode problems sorted by company frequency.`,
          url: `https://codejeet.com/difficulty/${level}`,
          numberOfItems: totalQuestions,
        })}
      />
    </div>
  );
}
