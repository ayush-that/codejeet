import { cache as reactCache } from "react";
import fs from "fs/promises";
import path from "path";
import { blogShardId } from "./blog/shards";

const DATA_DIR = path.join(process.cwd(), "public", "data");
const BLOG_DIR = path.join(DATA_DIR, "blog");
const BLOG_SHARDS_DIR = path.join(DATA_DIR, "blog-shards");

const cache = new Map<string, unknown>();

class AssetReadError extends Error {}

async function assetsBinding() {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    return getCloudflareContext().env?.ASSETS ?? null;
  } catch {
    return null;
  }
}

async function readFromAssets<T>(filePath: string): Promise<T | null> {
  const assets = await assetsBinding();
  if (!assets) return null;

  const relative = path
    .relative(DATA_DIR, filePath)
    .split(path.sep)
    .map(encodeURIComponent)
    .join("/");

  try {
    const response = await assets.fetch(new URL(`/data/${relative}`, "https://assets.local"));
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as T;
  } catch (cause) {
    throw new AssetReadError(`ASSETS read of ${relative} failed`, { cause });
  }
}

async function readJsonUncached<T>(filePath: string): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(filePath, "utf8")) as T;
  } catch (error) {
    const fromAssets = await readFromAssets<T>(filePath);
    if (fromAssets === null) throw error;
    return fromAssets;
  }
}

async function readJson<T>(filePath: string): Promise<T> {
  const cached = cache.get(filePath);
  if (cached) return cached as T;

  const data = await readJsonUncached<T>(filePath);
  cache.set(filePath, data);
  return data;
}

function isSafeBlogSlug(slug: string): boolean {
  return slug.length > 0 && !slug.includes("..") && !slug.includes("/");
}

export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  date: string;
  category: string;
  company?: string;
  tags?: string[];
  content: string;
}

export interface BlogIndexEntry {
  slug: string;
  title: string;
  description: string;
  date: string;
  category: string;
}

export async function getBlogIndex(dataDir: string = DATA_DIR): Promise<BlogIndexEntry[]> {
  return readJson(path.join(dataDir, "blog-index.json"));
}

export const getBlogPost = reactCache(async (slug: string): Promise<BlogPost | null> => {
  if (!isSafeBlogSlug(slug)) return null;

  try {
    const shard = await readJsonUncached<Record<string, BlogPost>>(
      path.join(BLOG_SHARDS_DIR, `${blogShardId(slug)}.json`)
    );
    return Object.hasOwn(shard, slug) ? shard[slug] : null;
  } catch (error) {
    if (error instanceof AssetReadError) throw error;
  }

  try {
    return await readJsonUncached<BlogPost>(path.join(BLOG_DIR, `${slug}.json`));
  } catch (error) {
    if (error instanceof AssetReadError) throw error;
    return null;
  }
});

export function buildBlogRelatedIndex(
  index: readonly BlogIndexEntry[],
  perCategory = 4
): Record<string, BlogIndexEntry[]> {
  const related: Record<string, BlogIndexEntry[]> = {};
  for (const post of index) {
    const list = (related[post.category] ??= []);
    if (list.length < perCategory) list.push(post);
  }
  return related;
}

export async function getRelatedBlogPosts(
  slug: string,
  category: string,
  limit = 3,
  dataDir: string = DATA_DIR
): Promise<BlogIndexEntry[]> {
  try {
    const related = await readJson<Record<string, BlogIndexEntry[]>>(
      path.join(dataDir, "blog-related.json")
    );
    if (Object.hasOwn(related, category)) {
      const list = related[category];
      const candidates = list.filter((post) => post.slug !== slug);
      // A list shorter than the per-category cap is already complete, so the
      // full index cannot offer more. Only a capped list with too few
      // candidates (e.g. a large custom limit) needs the fallback scan.
      if (candidates.length >= limit || list.length < 4) return candidates.slice(0, limit);
    }
  } catch {
    // missing or unreadable prebuilt file: fall back to the full index below
  }
  const index = await getBlogIndex(dataDir);
  return index.filter((post) => post.slug !== slug && post.category === category).slice(0, limit);
}
