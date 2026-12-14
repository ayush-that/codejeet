import { getDatabasePool } from "@/lib/database";
import { parseAdOrder } from "@/lib/advertising";
import { startAdCheckout } from "@/lib/dodo-ads";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const order = parseAdOrder(await req.json().catch(() => null));
  if (typeof order === "string") return Response.json({ error: order }, { status: 400 });

  const origin = process.env.NODE_ENV === "production" ? SITE_URL : new URL(req.url).origin;
  try {
    const checkoutUrl = await startAdCheckout(getDatabasePool(), order, origin);
    if (!checkoutUrl) {
      return Response.json({ error: "Checkout is not set up yet" }, { status: 503 });
    }
    return Response.json({ checkoutUrl });
  } catch (error) {
    console.error("Could not start ad checkout", error);
    return Response.json({ error: "Checkout is unavailable. Try again shortly." }, { status: 502 });
  }
}
