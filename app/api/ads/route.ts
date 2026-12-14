import { getDatabasePool } from "@/lib/database";
import { listLiveSponsors } from "@/lib/ads-repository";
import type { LiveSponsors } from "@/lib/advertising";

export const dynamic = "force-dynamic";

const TTL_MS = 30_000;
// During a database outage, last known ads are served for at most this long.
const STALE_MS = 10 * 60_000;
let checkedAt = 0;
let cached: { at: number; sponsors: LiveSponsors } | undefined;

// Paid ads currently running, keyed by placement. Every page view asks for
// this, so one database read serves all visitors for TTL_MS.
export async function GET() {
  if (Date.now() - checkedAt > TTL_MS) {
    checkedAt = Date.now();
    try {
      cached = { at: Date.now(), sponsors: await listLiveSponsors(getDatabasePool()) };
    } catch (error) {
      console.error("Could not load paid ads", error);
    }
  }
  const sponsors = cached && Date.now() - cached.at < STALE_MS ? cached.sponsors : {};
  return Response.json(sponsors, {
    headers: { "Cache-Control": "public, max-age=30" },
  });
}
