import { AD_PLACEMENTS, FALLBACK_SPONSOR } from "@/lib/advertising";
import { getLiveSponsors } from "@/lib/live-sponsors";

export const dynamic = "force-dynamic";

// Sends a click to the ad running in that slot, so the browser never navigates
// to a URL taken from a fetched response.
export async function GET(_req: Request, { params }: { params: Promise<{ placement: string }> }) {
  const { placement } = await params;
  const slot = AD_PLACEMENTS.find((item) => item === placement);
  if (!slot) return new Response("Not found", { status: 404 });

  const sponsor = (await getLiveSponsors())[slot] ?? FALLBACK_SPONSOR;
  return new Response(null, {
    status: 302,
    headers: { Location: sponsor.href, "Cache-Control": "no-store" },
  });
}
