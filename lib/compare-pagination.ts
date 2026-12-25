export const COMPARE_PAIRS_PER_PAGE = 100;

export function comparePageCount(pairCount: number): number {
  return Math.max(1, Math.ceil(pairCount / COMPARE_PAIRS_PER_PAGE));
}

export function parseComparePage(value: string, pageCount: number): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;

  const page = Number(value);
  if (!Number.isSafeInteger(page) || page < 2 || page > pageCount) return null;
  return page;
}

export function comparePairsForPage<T>(pairs: readonly T[], page: number): T[] {
  const start = (page - 1) * COMPARE_PAIRS_PER_PAGE;
  return pairs.slice(start, start + COMPARE_PAIRS_PER_PAGE);
}

export function comparePagePath(page: number): string {
  return page === 1 ? "/compare" : `/compare/page/${page}`;
}
