export const COMPANY_FILTER_QUESTIONS_PER_PAGE = 100;

export function companyFilterPageCount(questionCount: number): number {
  return Math.max(1, Math.ceil(questionCount / COMPANY_FILTER_QUESTIONS_PER_PAGE));
}

export function parseCompanyFilterPage(value: string, pageCount: number): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;

  const page = Number(value);
  if (!Number.isSafeInteger(page) || page < 2 || page > pageCount) return null;
  return page;
}

export function companyFilterQuestionsForPage<T>(questions: readonly T[], page: number): T[] {
  const start = (page - 1) * COMPANY_FILTER_QUESTIONS_PER_PAGE;
  return questions.slice(start, start + COMPANY_FILTER_QUESTIONS_PER_PAGE);
}

export function companyFilterPagePath(slug: string, filter: string, page: number): string {
  return page <= 1 ? `/company/${slug}/${filter}` : `/company/${slug}/${filter}/page/${page}`;
}

export function companyFilterDocumentTitle(title: string, page: number): string {
  if (page <= 1) return title;

  const label = ` - Page ${page}`;
  const paren = title.lastIndexOf(" (");
  if (paren !== -1) return `${title.slice(0, paren)}${label}${title.slice(paren)}`;

  const pipe = title.lastIndexOf(" | ");
  if (pipe !== -1) return `${title.slice(0, pipe)}${label}${title.slice(pipe)}`;

  return `${title}${label}`;
}
