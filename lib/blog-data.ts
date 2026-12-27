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
  related?: BlogIndexEntry[];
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

/**
 * Links each post to the next ones in its category, wrapping at the end, so every
 * post gets inbound links instead of the same first few getting all of them.
 */
export function relatedByCategory(
  index: readonly BlogIndexEntry[],
  limit = 3
): Map<string, BlogIndexEntry[]> {
  // Not Map.groupBy: engines still allows Node 20.
  const categories = new Map<string, BlogIndexEntry[]>();
  for (const post of index) {
    const posts = categories.get(post.category);
    if (posts) posts.push(post);
    else categories.set(post.category, [post]);
  }
  const related = new Map<string, BlogIndexEntry[]>();
  for (const posts of categories.values()) {
    posts.forEach((post, i) => {
      const count = Math.min(limit, posts.length - 1);
      related.set(
        post.slug,
        Array.from({ length: count }, (_, k) => posts[(i + k + 1) % posts.length])
      );
    });
  }
  return related;
}
