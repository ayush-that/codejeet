import { getDatabasePool } from "@/lib/database";
import { handleDodoWebhook } from "@/lib/dodo-ads";

export const dynamic = "force-dynamic";

// A non-2xx status makes Dodo retry the delivery later.
export async function POST(req: Request) {
  try {
    const status = await handleDodoWebhook(getDatabasePool(), await req.text(), req.headers);
    return new Response(null, { status });
  } catch (error) {
    console.error("Dodo webhook failed", error);
    return new Response(null, { status: 500 });
  }
}
