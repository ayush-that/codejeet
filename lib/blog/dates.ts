export function clampBlogDate(rawDate: string, today: string): string {
  if (!rawDate) return today;
  return rawDate > today ? today : rawDate;
}

/** The day the current posts were published. Newer posts set `published` in their frontmatter. */
export const BLOG_PUBLISHED_DATE = "2026-03-05";
