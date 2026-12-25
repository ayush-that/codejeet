export const COMPANY_QUESTIONS_PER_PAGE = 100;

export function companyPageCount(questionCount: number): number {
  return Math.max(1, Math.ceil(questionCount / COMPANY_QUESTIONS_PER_PAGE));
}

export function parseCompanyPage(value: string, pageCount: number): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;

  const page = Number(value);
  if (!Number.isSafeInteger(page) || page < 2 || page > pageCount) return null;
  return page;
}

export function companyQuestionsForPage<T>(questions: readonly T[], page: number): T[] {
  const start = (page - 1) * COMPANY_QUESTIONS_PER_PAGE;
  return questions.slice(start, start + COMPANY_QUESTIONS_PER_PAGE);
}

export function companyPagePath(slug: string, page: number): string {
  return page === 1 ? `/company/${slug}` : `/company/${slug}/page/${page}`;
}
