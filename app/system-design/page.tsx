import { redirect } from "next/navigation";
import { FIRST_SYSTEM_DESIGN_SLUG } from "@/lib/system-design/first-slug";

export const dynamic = "force-static";
export const dynamicParams = true;

export default async function SystemDesignIndexRedirect() {
  if (!FIRST_SYSTEM_DESIGN_SLUG) redirect("/");
  redirect(`/system-design/${encodeURIComponent(FIRST_SYSTEM_DESIGN_SLUG)}`);
}
