import { getDatabasePool } from "@/lib/database";
import { listLiveSponsors } from "@/lib/ads-repository";
import type { LiveSponsors } from "@/lib/advertising";

export const dynamic = "force-dynamic";

const TTL_MS = 30_000;
let cached: { at: number; sponsors: LiveSponsors } | undefined;

// Paid ads currently running, keyed by placement. Every page view asks for
// this, so one database read serves all visitors for TTL_MS.
export async function GET() {
  if (!cached || Date.now() - cached.at > TTL_MS) {
    try {
      cached = { at: Date.now(), sponsors: await listLiveSponsors(getDatabasePool()) };
    } catch (error) {
      console.error("Could not load paid ads", error);
      cached = { at: Date.now(), sponsors: cached?.sponsors ?? {} };
    }
  }
  return Response.json(cached.sponsors, {
    headers: { "Cache-Control": "public, max-age=30" },
  });
}
