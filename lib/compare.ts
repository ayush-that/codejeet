/** Minimum shared questions for a comparison page to be indexable. */
const MIN_COMPARE_SHARED = 3;

/** Detail records are grouped so the worker stays under the per-file and file-count caps. */
export const COMPARE_SHARD_COUNT = 16;

export function compareShardId(pair: string): number {
  let hash = 2166136261;
  for (let i = 0; i < pair.length; i++) {
    hash ^= pair.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % COMPARE_SHARD_COUNT;
}

/** Canonical pair slug: alphabetically ordered `a-vs-b`. */
export function comparePairSlug(companyA: string, companyB: string): string {
  const [first, second] = companyA < companyB ? [companyA, companyB] : [companyB, companyA];
  return `${first}-vs-${second}`;
}

export function parseComparePair(pair: string): { companyA: string; companyB: string } | null {
  const idx = pair.indexOf("-vs-");
  if (idx <= 0 || idx + 4 >= pair.length) return null;
  return { companyA: pair.slice(0, idx), companyB: pair.slice(idx + 4) };
}

/** Map a blog comparison slug to the canonical `/compare/{pair}` slug, if applicable. */
export function comparePairFromBlogSlug(blogSlug: string): string | null {
  const suffix = "-interview-comparison";
  if (!blogSlug.endsWith(suffix)) return null;

  const core = blogSlug.slice(0, -suffix.length);
  const idx = core.indexOf("-vs-");
  if (idx <= 0 || idx + 4 >= core.length) return null;

  const left = core.slice(0, idx);
  const right = core.slice(idx + 4);
  if (!left || !right) return null;

  return comparePairSlug(left, right);
}

export function isCompareIndexable(sharedCount: number): boolean {
  return sharedCount >= MIN_COMPARE_SHARED;
}
