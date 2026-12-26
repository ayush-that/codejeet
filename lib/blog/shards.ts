/** Blog post records are grouped so runtime stays under worker asset caps and avoids thousands of small files. */
export const BLOG_SHARD_COUNT = 16;

export function blogShardId(slug: string): number {
  let hash = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    hash ^= slug.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % BLOG_SHARD_COUNT;
}
