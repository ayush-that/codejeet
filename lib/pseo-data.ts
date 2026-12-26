import { cache as reactCache } from "react";
import fs from "fs/promises";
import path from "path";
import { compareShardId } from "./compare";

// Use explicit path segments so Turbopack doesn't over-bundle
const DATA_DIR = path.join(process.cwd(), "public", "data");
const PROBLEMS_DIR = path.join(DATA_DIR, "problems");

// In-memory cache for small bounded index files (company-index, topic-profiles, etc.).
const cache = new Map<string, unknown>();

export const MAX_CACHED_COMPARE_SHARDS = 2;
const compareShardCache = new Map<string, Record<string, ComparisonPair>>();
const compareShardInflight = new Map<string, Promise<Record<string, ComparisonPair>>>();

async function readCompareShard(filePath: string): Promise<Record<string, ComparisonPair>> {
  const cached = compareShardCache.get(filePath);
  if (cached) {
    compareShardCache.delete(filePath);
    compareShardCache.set(filePath, cached);
    return cached;
  }

  const inflight = compareShardInflight.get(filePath);
  if (inflight) return inflight;

  const promise = readJsonUncached<Record<string, ComparisonPair>>(filePath)
    .then((data) => {
      if (compareShardCache.has(filePath)) {
        compareShardCache.delete(filePath);
      } else if (compareShardCache.size >= MAX_CACHED_COMPARE_SHARDS) {
        const oldest = compareShardCache.keys().next().value;
        if (oldest !== undefined) compareShardCache.delete(oldest);
      }
      compareShardCache.set(filePath, data);
      return data;
    })
    .finally(() => {
      compareShardInflight.delete(filePath);
    });

  compareShardInflight.set(filePath, promise);
  return promise;
}

// A read that reached the binding but could not be completed. Distinct from a
// missing file, which is a normal miss the callers below turn into a 404.
class AssetReadError extends Error {}

// `public/` is not in the worker bundle: on Cloudflare Workers it is served
// through the ASSETS binding, so `fs` cannot see it at request time. Only routes
// that render on demand need this, e.g. /company/[slug]/[filter], whose
// generateStaticParams returns []. Imported lazily so dev, build and tests skip it.
async function assetsBinding() {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    return getCloudflareContext().env?.ASSETS ?? null;
  } catch {
    // No worker context (dev, tests, static generation).
    return null;
  }
}

// null means "not there". A read that fails for any other reason throws, so a
// broken or unreachable asset never masquerades as a missing file.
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
    // No copy on the binding either, so the file is genuinely missing. Rethrow
    // the filesystem error: getProblem / getComparisonPair rely on it to 404,
    // and it stays the miss signal in the worker, where fs fails for every path.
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

// === Company Profiles ===

export interface CompanyIndexEntry {
  slug: string;
  displayName: string;
  questionCount: number;
  difficultyDist: { easy: number; medium: number; hard: number };
  topTopics: { name: string; slug: string; count: number }[];
}

export interface CompanyProfile extends CompanyIndexEntry {
  questions: {
    slug: string;
    title: string;
    difficulty: string;
    acceptance: string;
    frequency: string;
    topics: string[];
  }[];
}

function isSafeCompanySlug(slug: string): boolean {
  return slug.length > 0 && !slug.includes("..") && !slug.includes("/");
}

export async function getAllCompanyProfiles(): Promise<Record<string, CompanyIndexEntry>> {
  return readJson(path.join(DATA_DIR, "company-index.json"));
}

export const getCompanyProfile = reactCache(
  async (slug: string): Promise<CompanyProfile | null> => {
    if (!isSafeCompanySlug(slug)) return null;
    try {
      return await readJsonUncached<CompanyProfile>(
        path.join(DATA_DIR, "companies", `${slug}.json`)
      );
    } catch (error) {
      if (error instanceof AssetReadError) throw error;
      return null;
    }
  }
);

// === Problem Data ===

export interface ScrapedProblem {
  id: string;
  title: string;
  slug: string;
  difficulty: string;
  category: string;
  content_html: string;
  content_markdown?: string;
  question: string;
  examples?: string;
  constraints?: string;
  topics: string[];
  total_accepted: number;
  total_submissions: number;
  acceptance_rate: string;
  similar_questions: { title: string; slug: string; difficulty: string; url: string }[];
  hints: string[];
}

export const getProblem = reactCache(async (slug: string): Promise<ScrapedProblem | null> => {
  try {
    return await readJsonUncached<ScrapedProblem>(path.join(PROBLEMS_DIR, `${slug}.json`));
  } catch (error) {
    // A missing problem is a normal 404. A read that reached the binding and
    // failed is not a miss, so let it surface instead of serving "Not Found".
    if (error instanceof AssetReadError) throw error;
    return null;
  }
});

export async function getProblemSlugs(): Promise<string[]> {
  return readJson(path.join(DATA_DIR, "problem-slugs.json"));
}

export async function getProblemCompanies(): Promise<Record<string, string[]>> {
  return readJson(path.join(DATA_DIR, "problem-companies.json"));
}

// === Topic Profiles ===

export interface TopicQuestion {
  slug: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  acceptance: string;
}

export interface TopicProfile {
  name: string;
  slug: string;
  questionCount: number;
  difficultyDist: { easy: number; medium: number; hard: number };
  topCompanies: { name: string; slug: string; count: number }[];
  questions: TopicQuestion[];
}

export async function getAllTopicProfiles(): Promise<Record<string, TopicProfile>> {
  return readJson(path.join(DATA_DIR, "topic-profiles.json"));
}

export async function getTopicProfile(slug: string): Promise<TopicProfile | null> {
  const profiles = await getAllTopicProfiles();
  return profiles[slug] ?? null;
}

// === Difficulty Profiles ===

export interface DifficultyQuestion extends TopicQuestion {
  companyCount: number;
}

export interface DifficultyProfile {
  level: string;
  totalQuestions: number;
  topCompanies: { slug: string; name: string; count: number }[];
  questions: DifficultyQuestion[];
}

export async function getAllDifficultyProfiles(): Promise<Record<string, DifficultyProfile>> {
  return readJson(path.join(DATA_DIR, "difficulty-profiles.json"));
}

export async function getDifficultyProfile(level: string): Promise<DifficultyProfile | null> {
  const profiles = await getAllDifficultyProfiles();
  return profiles[level] ?? null;
}

// === Cross-Product Data ===

export async function getFilterTypeLookup(): Promise<Record<string, "topic" | "difficulty">> {
  return readJson(path.join(DATA_DIR, "filter-type-lookup.json"));
}

export interface CompareQuestion {
  slug: string;
  title: string;
  difficulty: string;
  topics: string[];
}

interface CompareTopicStat {
  name: string;
  slug: string;
  count: number;
}

export interface ComparisonPair {
  pair: string;
  companyA: {
    slug: string;
    displayName: string;
    questionCount: number;
    difficultyDist: { easy: number; medium: number; hard: number };
  };
  companyB: {
    slug: string;
    displayName: string;
    questionCount: number;
    difficultyDist: { easy: number; medium: number; hard: number };
  };
  sharedCount: number;
  uniqueToACount: number;
  uniqueToBCount: number;
  sharedProblems: CompareQuestion[];
  exclusiveToA: CompareQuestion[];
  exclusiveToB: CompareQuestion[];
  topSharedTopics: CompareTopicStat[];
  blogSlug?: string;
}

export interface ComparisonIndexEntry {
  pair: string;
  companyA: { slug: string; displayName: string; questionCount: number };
  companyB: { slug: string; displayName: string; questionCount: number };
  sharedCount: number;
  uniqueToACount: number;
  uniqueToBCount: number;
}

export async function getComparisonIndex(): Promise<ComparisonIndexEntry[]> {
  return readJson(path.join(DATA_DIR, "comparison-index.json"));
}

export const getComparisonPair = reactCache(
  async (pair: string): Promise<ComparisonPair | null> => {
    try {
      const shard = await readCompareShard(
        path.join(DATA_DIR, "compare-shards", `${compareShardId(pair)}.json`)
      );
      return Object.hasOwn(shard, pair) ? shard[pair] : null;
    } catch (error) {
      if (error instanceof AssetReadError) throw error;
    }

    // Data built before shards existed. The prebuild step removes this directory.
    try {
      return await readJsonUncached<ComparisonPair>(path.join(DATA_DIR, "compare", `${pair}.json`));
    } catch (error) {
      if (error instanceof AssetReadError) throw error;
      return null;
    }
  }
);

// === Sitemap ===
