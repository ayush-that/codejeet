import fs from "fs/promises";
import path from "path";
import {
  decodeDashboardPayload,
  toDisplayRow,
  type DashboardIndex,
  type DisplayRow,
} from "./decode";
import { computeStats, filterLinks, sortLinks, type Stats } from "./query";
import type { DashboardPayload, Difficulty } from "./schema";

// The server-rendered first page of the default dashboard view: free questions
// sorted by frequency desc, page 1 of 10. Rendered into HTML so first paint
// shows real rows instead of skeletons, while the client store still loads the
// full index in the background for search, filters and pagination.
export interface DashboardInitialSnapshot {
  rows: DisplayRow[];
  stats: Pick<Stats, "total" | "easy" | "medium" | "hard">;
  totalFiltered: number;
  topics: string[];
}

export function buildDashboardInitialSnapshot(
  index: DashboardIndex,
  pageSize = 10
): DashboardInitialSnapshot {
  const filtered = filterLinks(index, {
    search: "",
    difficulties: [],
    topics: [],
    timeframe: "all",
    premium: "free",
  });
  const sorted = sortLinks(index, filtered, "desc", null);
  const stats = computeStats(index, filtered, {});
  return {
    rows: sorted.slice(0, pageSize).map((i) => toDisplayRow(index, i)),
    stats: {
      total: stats.total,
      easy: stats.easy,
      medium: stats.medium,
      hard: stats.hard,
    },
    totalFiltered: filtered.length,
    topics: index.topics,
  };
}

function isDashboardPayload(value: unknown): value is DashboardPayload {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<DashboardPayload>;
  return (
    candidate.v === 2 &&
    Array.isArray(candidate.topics) &&
    Array.isArray(candidate.companies) &&
    Array.isArray(candidate.problems) &&
    Array.isArray(candidate.links)
  );
}

async function readDashboardPayload(): Promise<DashboardPayload | null> {
  const filePath = path.join(process.cwd(), "public", "data", "dashboard.json");
  try {
    const parsed: unknown = JSON.parse(await fs.readFile(filePath, "utf8"));
    return isDashboardPayload(parsed) ? parsed : null;
  } catch {
    // On Cloudflare Workers public/ is only reachable through the ASSETS
    // binding. Imported lazily so dev, build and tests skip it.
    try {
      const { getCloudflareContext } = await import("@opennextjs/cloudflare");
      const assets = getCloudflareContext().env?.ASSETS;
      if (!assets) return null;
      const response = await assets.fetch(new URL("/data/dashboard.json", "https://assets.local"));
      if (!response.ok) return null;
      const parsed: unknown = await response.json();
      return isDashboardPayload(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
}

export interface InitialSnapshotStatsResult {
  stats: Stats;
  solvedPending: boolean;
}

// Solved counts can only be exact when every checked slug is one of the
// snapshot rows. A checked slug from anywhere else in the index means the
// true counts are unknowable until the full index arrives, so report zeroes
// with solvedPending instead of false precision.
export function computeInitialSnapshotStats(
  snapshot: DashboardInitialSnapshot,
  solved: Record<string, boolean>
): InitialSnapshotStatsResult {
  const rowsBySlug = new Map<string, Difficulty>();
  for (const row of snapshot.rows) {
    if (!rowsBySlug.has(row.slug)) rowsBySlug.set(row.slug, row.difficulty);
  }

  let easySolved = 0;
  let mediumSolved = 0;
  let hardSolved = 0;
  for (const [slug, isSolved] of Object.entries(solved)) {
    if (isSolved !== true) continue;
    const difficulty = rowsBySlug.get(slug);
    if (difficulty === undefined) {
      return {
        stats: {
          total: snapshot.stats.total,
          totalSolved: 0,
          easy: snapshot.stats.easy,
          easySolved: 0,
          medium: snapshot.stats.medium,
          mediumSolved: 0,
          hard: snapshot.stats.hard,
          hardSolved: 0,
        },
        solvedPending: true,
      };
    }
    if (difficulty === "Easy") easySolved++;
    else if (difficulty === "Medium") mediumSolved++;
    else hardSolved++;
  }

  return {
    stats: {
      total: snapshot.stats.total,
      totalSolved: easySolved + mediumSolved + hardSolved,
      easy: snapshot.stats.easy,
      easySolved,
      medium: snapshot.stats.medium,
      mediumSolved,
      hard: snapshot.stats.hard,
      hardSolved,
    },
    solvedPending: false,
  };
}

export async function getDashboardInitialSnapshot(): Promise<DashboardInitialSnapshot | null> {
  const payload = await readDashboardPayload();
  if (!payload) return null;
  return buildDashboardInitialSnapshot(decodeDashboardPayload(payload));
}
