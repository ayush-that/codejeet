import { getProblem, getProblemCompanies, type ScrapedProblem } from "@/lib/pseo-data";

export interface ProblemLookupDeps {
  loadProblem?: (slug: string) => Promise<ScrapedProblem | null>;
  loadCompanies?: () => Promise<Record<string, string[]>>;
}

export async function loadProblemWithCompanies(
  slug: string,
  deps: ProblemLookupDeps = {}
): Promise<{ problem: ScrapedProblem; companies: string[] } | null> {
  const loadProblem = deps.loadProblem ?? getProblem;
  const loadCompanies = deps.loadCompanies ?? getProblemCompanies;

  const problemPromise = loadProblem(slug);
  const companiesPromise = loadCompanies();
  // Prevent an unhandled rejection if the problem is missing and we return early.
  companiesPromise.catch(() => {});

  const problem = await problemPromise;
  if (!problem) return null;

  const companiesMap = await companiesPromise;
  return { problem, companies: companiesMap[slug] ?? [] };
}
