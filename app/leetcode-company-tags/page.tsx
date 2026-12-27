import type { Metadata } from "next";
import Link from "next/link";
import { legalMetadata } from "@/components/legal/LegalPage";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { Faq } from "@/components/seo/Faq";
import { sortCompanySummaries } from "@/lib/companies-store";
import { getAllCompanyProfiles } from "@/lib/pseo-data";
import { COMPANY_TAGS_PATH, DATA_SOURCE_URL, DATA_UPDATED_LABEL } from "@/lib/site";

export const dynamic = "force-static";

export const metadata: Metadata = legalMetadata({
  title: "Free LeetCode Company Tags (LeetCode Premium Alternative)",
  description:
    "See which LeetCode problems each company asks, free and without an account. How CodeJeet compares with LeetCode Premium and GitHub lists.",
  path: COMPANY_TAGS_PATH,
});

const COMPARISON = [
  ["Price", "Free", "$35 a month or $159 a year (US)", "Free"],
  ["Account needed", "No", "Yes", "No"],
  [
    "Where the company data comes from",
    "Public liquidslr snapshot of LeetCode's tags",
    "LeetCode's own, live",
    "Varies by repository",
  ],
  ["Browse, search and filter", "Yes", "Yes", "CSV or Markdown files"],
  ["Progress tracking", "Yes", "Yes", "No"],
  ["Opens Premium-only problems", "No", "Yes", "No"],
  ["Run code against tests", "No, links to LeetCode", "Yes", "No"],
];

const FAQS = [
  {
    question: "Can I get LeetCode company tags for free?",
    answer:
      "Yes. CodeJeet lists the problems reported for each company at no cost and without an account. The lists come from the public liquidslr dataset, which is based on LeetCode's company tags. They are a dated snapshot, not the live Premium list.",
  },
  {
    question: "Are free company tag lists accurate?",
    answer:
      "Treat them as practice priorities, not a preview of your interview. They are a dated snapshot, and smaller companies have far fewer problems listed than large ones.",
  },
  {
    question: "How much is LeetCode Premium?",
    answer:
      "In December 2026 LeetCode's US price was $35 a month or $159 a year. Check leetcode.com/subscribe for the current price.",
  },
];

const cell = "px-4 py-3 align-top";

export default async function CompanyTagsPage() {
  const companies = sortCompanySummaries(Object.values(await getAllCompanyProfiles()));

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Breadcrumbs items={[{ name: "Company tags", href: COMPANY_TAGS_PATH }]} />

      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Free LeetCode company tags
        </h1>
        <p className="mt-3 leading-relaxed">
          CodeJeet shows which LeetCode problems each of 660+ companies has been reported to ask,
          free and without an account. It is an alternative to LeetCode Premium if company lists are
          the only thing you would pay for.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Updated {DATA_UPDATED_LABEL} from the{" "}
          <a href={DATA_SOURCE_URL} className="underline underline-offset-2 hover:text-foreground">
            liquidslr dataset
          </a>
          . CodeJeet is not affiliated with LeetCode.
        </p>
      </header>

      <section className="mb-10" aria-label="Comparison">
        <h2 className="text-lg font-semibold mb-4">CodeJeet vs LeetCode Premium vs GitHub lists</h2>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-muted-foreground">
                <th className={cell}></th>
                <th className={`${cell} font-medium`}>CodeJeet</th>
                <th className={`${cell} font-medium`}>LeetCode Premium</th>
                <th className={`${cell} font-medium`}>GitHub lists</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map(([label, ...values]) => (
                <tr key={label} className="border-b last:border-0">
                  <th scope="row" className={`${cell} text-left font-medium`}>
                    {label}
                  </th>
                  {values.map((value, i) => (
                    <td key={i} className={`${cell} text-muted-foreground`}>
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Pay for Premium if you want LeetCode&apos;s live tags, the locked problems or its editor
          tools.
        </p>
      </section>

      <section aria-label="Companies">
        <h2 className="text-lg font-semibold mb-4">Companies with the most reported problems</h2>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-muted-foreground">
                <th className={`${cell} font-medium`}>Company</th>
                <th className={`${cell} font-medium`}>Problems</th>
                <th className={`${cell} font-medium`}>Easy</th>
                <th className={`${cell} font-medium`}>Medium</th>
                <th className={`${cell} font-medium`}>Hard</th>
              </tr>
            </thead>
            <tbody>
              {companies.slice(0, 25).map((company) => (
                <tr key={company.slug} className="border-b last:border-0">
                  <td className={cell}>
                    <Link
                      href={`/company/${company.slug}`}
                      prefetch={false}
                      className="font-medium underline-offset-2 hover:underline"
                    >
                      {company.displayName}
                    </Link>
                  </td>
                  <td className={cell}>{company.questionCount.toLocaleString()}</td>
                  <td className={cell}>{company.difficultyDist.easy}</td>
                  <td className={cell}>{company.difficultyDist.medium}</td>
                  <td className={cell}>{company.difficultyDist.hard}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          <Link href="/companies" className="underline underline-offset-2 hover:text-foreground">
            All companies
          </Link>
          . Filter by the last 30 days, 3 months or 6 months in the{" "}
          <Link href="/dashboard" className="underline underline-offset-2 hover:text-foreground">
            tracker
          </Link>
          , where recent reports exist.
        </p>
      </section>

      <Faq items={FAQS} />
    </div>
  );
}
