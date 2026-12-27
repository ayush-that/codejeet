import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getCompanyProfile,
  getFilterTypeLookup,
  getProblem,
  getProblemCompanies,
  getTopicProfile,
} from "@/lib/pseo-data";
import { capitalizeWords } from "@/utils/utils";
import { collectionJsonLd, problemJsonLd } from "@/lib/seo";
import {
  COMPANY_FILTER_QUESTIONS_PER_PAGE,
  companyFilterDocumentTitle,
  companyFilterPageCount,
  companyFilterPagePath,
  companyFilterQuestionsForPage,
} from "@/lib/company-filter-pagination";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { ProblemLink, getAvailableProblemSlugs } from "@/components/seo/ProblemLink";
import { DifficultyBadge } from "@/components/ui/difficulty-badge";
import { OG_DEFAULTS } from "@/lib/site";

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

const paginationControlClass =
  "inline-flex h-8 items-center justify-center whitespace-nowrap rounded-[2px] border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors";
const paginationLinkClass = `${paginationControlClass} hover:border-foreground/40 hover:bg-accent`;

type FilterType = "topic" | "difficulty" | "problem";
type CompanyProfile = NonNullable<Awaited<ReturnType<typeof getCompanyProfile>>>;
type CompanyQuestion = CompanyProfile["questions"][number];

function toTopicSlug(topic: string): string {
  return topic
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

async function topicLabelFor(filter: string, questions: { topics: string[] }[]): Promise<string> {
  const profile = await getTopicProfile(filter);
  if (profile?.name) return profile.name;
  for (const q of questions) {
    const match = q.topics.find((t) => toTopicSlug(t) === filter);
    if (match) return match;
  }
  return filter;
}

async function resolveFilterType(filter: string): Promise<FilterType> {
  const lookup = await getFilterTypeLookup();
  return lookup[filter] ?? "problem";
}

function filterQuestions(
  questions: readonly CompanyQuestion[],
  filter: string,
  filterType: "topic" | "difficulty"
): CompanyQuestion[] {
  if (filterType === "topic") {
    return questions.filter((q) => q.topics.some((t) => toTopicSlug(t) === filter));
  }
  return questions.filter((q) => q.difficulty.toLowerCase() === filter);
}

function canonicalFor(slug: string, filter: string, page: number): string {
  return `https://codejeet.com${companyFilterPagePath(slug, filter, page)}`;
}

export async function loadCompanyProfileAndFilterType(
  slug: string,
  filter: string,
  deps: {
    getCompanyProfile: typeof getCompanyProfile;
    resolveFilterType: typeof resolveFilterType;
  } = { getCompanyProfile, resolveFilterType }
): Promise<{
  profile: NonNullable<Awaited<ReturnType<typeof getCompanyProfile>>>;
  filterType: FilterType;
} | null> {
  const profilePromise = deps.getCompanyProfile(slug);
  const filterTypePromise = deps.resolveFilterType(filter);
  // Keep the 404 intact when the slug is unknown even if the lookup rejects.
  filterTypePromise.catch(() => {});
  const profile = await profilePromise;
  if (!profile) return null;
  const filterType = await filterTypePromise;
  return { profile, filterType };
}

export async function companyFilterMetadata(
  slug: string,
  filter: string,
  page = 1
): Promise<Metadata> {
  const loaded = await loadCompanyProfileAndFilterType(slug, filter);
  if (!loaded) return notFound();
  const { profile, filterType } = loaded;

  const { displayName, questions } = profile;

  if (filterType === "topic") {
    const topicLabel = await topicLabelFor(filter, questions);
    const count = filterQuestions(questions, filter, "topic").length;
    const canonical = canonicalFor(slug, filter, page);

    return {
      title: companyFilterDocumentTitle(
        `${displayName} ${topicLabel} Interview Questions (${count} Problems)`,
        page
      ),
      description:
        `Practice ${count} ${topicLabel} problems asked at ${displayName}. ` +
        `Filter by difficulty and frequency. Sorted by interview frequency.`,
      alternates: { canonical },
      robots: { index: false, follow: true },
      openGraph: {
        ...OG_DEFAULTS,
        title: companyFilterDocumentTitle(
          `${displayName} ${topicLabel} Interview Questions | CodeJeet`,
          page
        ),
        description: `Browse ${count} ${topicLabel} LeetCode problems asked at ${displayName}.`,
        type: "website",
        url: canonical,
      },
    };
  }

  if (filterType === "difficulty") {
    const diffLabel = DIFFICULTY_LABELS[filter] ?? filter;
    const count = filterQuestions(questions, filter, "difficulty").length;
    const canonical = canonicalFor(slug, filter, page);

    return {
      title: companyFilterDocumentTitle(
        `${displayName} ${diffLabel} Interview Questions (${count} Problems)`,
        page
      ),
      description:
        `Practice ${count} ${diffLabel.toLowerCase()} difficulty problems asked at ${displayName}. ` +
        `Sorted by interview frequency.`,
      alternates: { canonical },
      robots: { index: false, follow: true },
      openGraph: {
        ...OG_DEFAULTS,
        title: companyFilterDocumentTitle(
          `${displayName} ${diffLabel} Interview Questions | CodeJeet`,
          page
        ),
        description: `Browse ${count} ${diffLabel.toLowerCase()} LeetCode problems asked at ${displayName}.`,
        type: "website",
        url: canonical,
      },
    };
  }

  const companyQuestion = questions.find((q) => q.slug === filter);
  if (!companyQuestion) return notFound();
  const problem = await getProblem(filter);
  const { title, difficulty, acceptance, topics } = companyQuestion;

  return {
    title: `${title} \u2014 ${displayName} Interview Question`,
    description:
      `${title} is a ${difficulty.toLowerCase()} LeetCode problem asked at ${displayName}. ` +
      `${acceptance} acceptance rate. Topics: ${topics.slice(0, 4).join(", ")}.`,
    alternates: {
      canonical: problem
        ? `https://codejeet.com/problem/${filter}`
        : `https://codejeet.com/company/${slug}/${filter}`,
    },
    robots: { index: false, follow: true },
    openGraph: {
      ...OG_DEFAULTS,
      title: `${title} \u2014 ${displayName} Interview Question | CodeJeet`,
      description: `${title} at ${displayName}. ${difficulty}, ${acceptance} acceptance.`,
      type: "article",
      url: `https://codejeet.com/company/${slug}/${filter}`,
    },
  };
}

export async function CompanyFilterPage({
  slug,
  filter,
  page = 1,
}: {
  slug: string;
  filter: string;
  page?: number;
}) {
  const [profile, filterType, availableSlugs] = await Promise.all([
    getCompanyProfile(slug),
    resolveFilterType(filter),
    getAvailableProblemSlugs(),
  ]);
  if (!profile) return notFound();

  if (filterType === "topic") {
    return (
      <TopicFilterView
        slug={slug}
        filter={filter}
        profile={profile}
        page={page}
        availableSlugs={availableSlugs}
      />
    );
  }

  if (filterType === "difficulty") {
    return (
      <DifficultyFilterView
        slug={slug}
        filter={filter}
        profile={profile}
        page={page}
        availableSlugs={availableSlugs}
      />
    );
  }

  if (page > 1) return notFound();
  return (
    <ProblemFilterView
      slug={slug}
      filter={filter}
      profile={profile}
      availableSlugs={availableSlugs}
    />
  );
}

export async function listedCompanyFilterCount(
  slug: string,
  filter: string
): Promise<number | null> {
  const profile = await getCompanyProfile(slug);
  if (!profile) return null;

  const filterType = await resolveFilterType(filter);
  if (filterType === "problem") return null;

  const count = filterQuestions(profile.questions, filter, filterType).length;
  return count === 0 ? null : count;
}

function QuestionPagination({
  slug,
  filter,
  page,
  total,
  shown,
}: {
  slug: string;
  filter: string;
  page: number;
  total: number;
  shown: number;
}) {
  const pageCount = companyFilterPageCount(total);
  if (pageCount <= 1) {
    return (
      <p className="mt-3 text-xs text-muted-foreground">
        Showing {total} {total === 1 ? "question" : "questions"}
      </p>
    );
  }

  const first = (page - 1) * COMPANY_FILTER_QUESTIONS_PER_PAGE + 1;
  const last = first + shown - 1;

  return (
    <nav className="mt-4 flex flex-col items-center gap-3" aria-label="Question pages">
      <p className="text-xs text-muted-foreground">
        Showing {first}-{last} of {total} questions
      </p>
      <div className="flex items-center justify-center gap-4">
        {page > 1 ? (
          <Link
            href={companyFilterPagePath(slug, filter, page - 1)}
            className={paginationLinkClass}
          >
            Previous
          </Link>
        ) : (
          <span className={`${paginationControlClass} opacity-50`} aria-hidden="true">
            Previous
          </span>
        )}
        <span className="text-sm text-muted-foreground">
          Page {page} of {pageCount}
        </span>
        {page < pageCount ? (
          <Link
            href={companyFilterPagePath(slug, filter, page + 1)}
            className={paginationLinkClass}
          >
            Next
          </Link>
        ) : (
          <span className={`${paginationControlClass} opacity-50`} aria-hidden="true">
            Next
          </span>
        )}
      </div>
    </nav>
  );
}

async function TopicFilterView({
  slug,
  filter,
  profile,
  page,
  availableSlugs,
}: {
  slug: string;
  filter: string;
  profile: CompanyProfile;
  page: number;
  availableSlugs: ReadonlySet<string>;
}) {
  const { displayName, questions } = profile;
  const topicLabel = await topicLabelFor(filter, questions);
  const filtered = filterQuestions(questions, filter, "topic");

  if (filtered.length === 0) return notFound();
  const pageCount = companyFilterPageCount(filtered.length);
  if (page > pageCount) return notFound();

  const pageQuestions = companyFilterQuestionsForPage(filtered, page);
  const diffDist = { easy: 0, medium: 0, hard: 0 };
  for (const q of filtered) {
    const key = q.difficulty.toLowerCase() as "easy" | "medium" | "hard";
    if (key in diffDist) diffDist[key]++;
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <Breadcrumbs
        items={[
          { name: "Companies", href: "/companies" },
          { name: displayName, href: `/company/${slug}` },
          { name: topicLabel, href: `/company/${slug}/${filter}` },
          ...(page > 1
            ? [{ name: `Page ${page}`, href: companyFilterPagePath(slug, filter, page) }]
            : []),
        ]}
      />

      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {displayName} {topicLabel} Questions
        </h1>
        <p className="mt-2 text-muted-foreground">
          {filtered.length} {topicLabel.toLowerCase()}{" "}
          {filtered.length === 1 ? "problem" : "problems"} asked at {displayName} interviews
        </p>
      </header>

      <section className="mb-8" aria-label="Difficulty breakdown">
        <div className="flex flex-wrap gap-3">
          {(["Easy", "Medium", "Hard"] as const).map((d) => {
            const count = diffDist[d.toLowerCase() as "easy" | "medium" | "hard"];
            if (count === 0) return null;
            return <DifficultyBadge key={d} difficulty={d} count={count} showCount />;
          })}
        </div>
      </section>

      <section aria-label="Questions">
        <h2 className="text-lg font-semibold mb-4">Questions</h2>
        <QuestionTable questions={pageQuestions} availableSlugs={availableSlugs} />
        <QuestionPagination
          slug={slug}
          filter={filter}
          page={page}
          total={filtered.length}
          shown={pageQuestions.length}
        />
      </section>

      <nav className="mt-8 flex flex-wrap gap-3" aria-label="Related pages">
        <Link
          href={`/company/${slug}`}
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          All {displayName} Questions
        </Link>
        <Link
          href={`/topic/${filter}`}
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          All {topicLabel} Questions
        </Link>
      </nav>

      <JsonLd
        data={collectionJsonLd({
          name: `${displayName} ${topicLabel} Interview Questions`,
          description: `${filtered.length} ${topicLabel} LeetCode problems asked at ${displayName} interviews.`,
          url: canonicalFor(slug, filter, page),
          numberOfItems: filtered.length,
        })}
      />
    </div>
  );
}

function DifficultyFilterView({
  slug,
  filter,
  profile,
  page,
  availableSlugs,
}: {
  slug: string;
  filter: string;
  profile: CompanyProfile;
  page: number;
  availableSlugs: ReadonlySet<string>;
}) {
  const { displayName, questions } = profile;
  const diffLabel = DIFFICULTY_LABELS[filter] ?? filter;
  const filtered = filterQuestions(questions, filter, "difficulty");

  if (filtered.length === 0) return notFound();
  const pageCount = companyFilterPageCount(filtered.length);
  if (page > pageCount) return notFound();

  const pageQuestions = companyFilterQuestionsForPage(filtered, page);
  const topicCounts = new Map<string, number>();
  for (const q of filtered) {
    for (const t of q.topics) {
      topicCounts.set(t, (topicCounts.get(t) || 0) + 1);
    }
  }
  const topTopics = Array.from(topicCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <Breadcrumbs
        items={[
          { name: "Companies", href: "/companies" },
          { name: displayName, href: `/company/${slug}` },
          { name: diffLabel, href: `/company/${slug}/${filter}` },
          ...(page > 1
            ? [{ name: `Page ${page}`, href: companyFilterPagePath(slug, filter, page) }]
            : []),
        ]}
      />

      <header className="mb-8">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {displayName} {diffLabel} Questions
          </h1>
          <DifficultyBadge difficulty={diffLabel as "Easy" | "Medium" | "Hard"} />
        </div>
        <p className="mt-2 text-muted-foreground">
          {filtered.length} {diffLabel.toLowerCase()}{" "}
          {filtered.length === 1 ? "problem" : "problems"} asked at {displayName} interviews
        </p>
      </header>

      {topTopics.length > 0 && (
        <section className="mb-8" aria-label="Top topics">
          <h2 className="text-lg font-semibold mb-4">Top Topics</h2>
          <div className="flex flex-wrap gap-2">
            {topTopics.map(([topic, count]) => (
              <Link
                key={topic}
                href={`/topic/${toTopicSlug(topic)}`}
                prefetch={false}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                {topic}
                <span className="text-muted-foreground">({count})</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section aria-label="Questions">
        <h2 className="text-lg font-semibold mb-4">Questions</h2>
        <QuestionTable questions={pageQuestions} availableSlugs={availableSlugs} />
        <QuestionPagination
          slug={slug}
          filter={filter}
          page={page}
          total={filtered.length}
          shown={pageQuestions.length}
        />
      </section>

      <nav className="mt-8 flex flex-wrap gap-3" aria-label="Related pages">
        <Link
          href={`/company/${slug}`}
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          All {displayName} Questions
        </Link>
        <Link
          href={`/difficulty/${filter}`}
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          All {diffLabel} Questions
        </Link>
      </nav>

      <JsonLd
        data={collectionJsonLd({
          name: `${displayName} ${diffLabel} Interview Questions`,
          description: `${filtered.length} ${diffLabel.toLowerCase()} LeetCode problems asked at ${displayName} interviews.`,
          url: canonicalFor(slug, filter, page),
          numberOfItems: filtered.length,
        })}
      />
    </div>
  );
}

async function ProblemFilterView({
  slug,
  filter,
  profile,
  availableSlugs,
}: {
  slug: string;
  filter: string;
  profile: CompanyProfile;
  availableSlugs: ReadonlySet<string>;
}) {
  const { displayName, questions } = profile;

  const companyQuestion = questions.find((q) => q.slug === filter);
  if (!companyQuestion) return notFound();

  const [problem, companiesMap] = await Promise.all([getProblem(filter), getProblemCompanies()]);
  const otherCompanies = (companiesMap[filter] ?? []).filter((c) => c !== slug);

  const description = problem?.question
    ? problem.question.length > 300
      ? problem.question.slice(0, 300).trimEnd() + "..."
      : problem.question
    : null;

  const questionTopicSlugs = new Set(companyQuestion.topics.map(toTopicSlug));
  const related = questions
    .filter(
      (q) => q.slug !== filter && q.topics.some((t) => questionTopicSlugs.has(toTopicSlug(t)))
    )
    .slice(0, 5);

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Breadcrumbs
        items={[
          { name: "Companies", href: "/companies" },
          { name: displayName, href: `/company/${slug}` },
          { name: companyQuestion.title, href: `/company/${slug}/${filter}` },
        ]}
      />

      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {companyQuestion.title} at {displayName}
        </h1>
        <div className="flex flex-wrap items-center gap-3 mt-3">
          <DifficultyBadge difficulty={companyQuestion.difficulty as "Easy" | "Medium" | "Hard"} />
          <span className="text-sm text-muted-foreground">
            {companyQuestion.acceptance} acceptance
          </span>
        </div>
      </header>

      <section className="mb-6 rounded-lg border bg-muted/30 px-4 py-3">
        <p className="text-sm text-muted-foreground">
          This problem has{" "}
          <span className="font-semibold text-foreground">{companyQuestion.frequency}</span>{" "}
          frequency at {displayName}.
        </p>
      </section>

      {description && (
        <section className="mb-8" aria-label="Problem description">
          <h2 className="text-lg font-semibold mb-3">Problem Description</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
          <Link
            href={`/problem/${filter}`}
            className="inline-block mt-3 text-sm font-medium text-primary hover:underline"
          >
            Read full problem and hints
          </Link>
        </section>
      )}

      {companyQuestion.topics.length > 0 && (
        <section className="mb-8" aria-label="Topics">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">
            Topics
          </h2>
          <div className="flex flex-wrap gap-2">
            {companyQuestion.topics.map((topic) => (
              <Link
                key={topic}
                href={`/topic/${toTopicSlug(topic)}`}
                prefetch={false}
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
              >
                {topic}
              </Link>
            ))}
          </div>
        </section>
      )}

      {otherCompanies.length > 0 && (
        <section className="mb-8" aria-label="Other companies">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">
            Also asked at {otherCompanies.length}{" "}
            {otherCompanies.length === 1 ? "company" : "companies"}
          </h2>
          <div className="flex flex-wrap gap-2">
            {otherCompanies.slice(0, 20).map((companySlug) => (
              <Link
                key={companySlug}
                href={`/company/${companySlug}`}
                prefetch={false}
                className="px-2 py-1 rounded-full text-xs bg-secondary text-secondary-foreground hover:bg-accent transition-colors"
              >
                {capitalizeWords(companySlug)}
              </Link>
            ))}
            {otherCompanies.length > 20 && (
              <span className="px-2 py-1 rounded-full text-xs bg-secondary text-muted-foreground">
                +{otherCompanies.length - 20} more
              </span>
            )}
          </div>
        </section>
      )}

      <hr className="border-border mb-8" />

      <div className="mb-8">
        <ProblemLink
          slug={filter}
          availableSlugs={availableSlugs}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          {problem ? "View Full Problem" : "View on LeetCode"}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="shrink-0"
          >
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
        </ProblemLink>
      </div>

      {related.length > 0 && (
        <section aria-label="Related questions">
          <h2 className="text-lg font-semibold mb-4">More {displayName} Questions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {related.map((q) => (
              <Link
                key={q.slug}
                href={`/company/${slug}/${q.slug}`}
                prefetch={false}
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg border border-border bg-card hover:bg-accent transition-colors"
              >
                <span className="text-sm font-medium text-card-foreground truncate">{q.title}</span>
                <DifficultyBadge difficulty={q.difficulty as "Easy" | "Medium" | "Hard"} />
              </Link>
            ))}
          </div>
          <Link
            href={`/company/${slug}`}
            className="inline-block mt-4 text-sm font-medium text-primary hover:underline"
          >
            View all {displayName} questions
          </Link>
        </section>
      )}

      <JsonLd
        data={problemJsonLd({
          name: `${companyQuestion.title} at ${displayName}`,
          description:
            `${companyQuestion.title} is a ${companyQuestion.difficulty.toLowerCase()} interview question asked at ${displayName}. ` +
            `Topics: ${companyQuestion.topics.join(", ")}.`,
          url: `https://codejeet.com/company/${slug}/${filter}`,
          difficulty: companyQuestion.difficulty,
          topics: companyQuestion.topics,
        })}
      />
    </div>
  );
}

function QuestionTable({
  questions,
  availableSlugs,
}: {
  questions: CompanyQuestion[];
  availableSlugs: ReadonlySet<string>;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50 text-left text-muted-foreground">
            <th className="px-4 py-3 font-medium">Title</th>
            <th className="px-4 py-3 font-medium">Difficulty</th>
            <th className="px-4 py-3 font-medium hidden sm:table-cell">Acceptance</th>
            <th className="px-4 py-3 font-medium hidden sm:table-cell">Frequency</th>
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
              <td className="px-4 py-3">
                <DifficultyBadge difficulty={q.difficulty as "Easy" | "Medium" | "Hard"} />
              </td>
              <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">
                {q.acceptance}
              </td>
              <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">
                {q.frequency}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
