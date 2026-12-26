import { getLiveSponsors } from "@/lib/live-sponsors";

export const dynamic = "force-dynamic";

// Paid ads currently running, keyed by placement. Every page view asks for
// this, so one database read serves all visitors until the cache expires.
export async function GET() {
  return Response.json(await getLiveSponsors(), {
    headers: {
      "Cache-Control": "public, max-age=30, s-maxage=30, stale-while-revalidate=300",
      "CDN-Cache-Control": "public, max-age=30, stale-while-revalidate=300",
    },
  });
}
