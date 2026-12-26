import fs from "fs/promises";
import path from "path";
import { decodeDashboardPayload } from "./decode";
import { buildDashboardInitialSnapshot, type DashboardInitialSnapshot } from "./initial-shared";
import type { DashboardPayload } from "./schema";

export {
  buildDashboardInitialSnapshot,
  computeInitialSnapshotStats,
  type DashboardInitialSnapshot,
  type InitialSnapshotStatsResult,
} from "./initial-shared";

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

export async function getDashboardInitialSnapshot(): Promise<DashboardInitialSnapshot | null> {
  const payload = await readDashboardPayload();
  if (!payload) return null;
  return buildDashboardInitialSnapshot(decodeDashboardPayload(payload));
}
