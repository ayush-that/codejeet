import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { resolveLegacyPath } from "@/lib/company-aliases";

// Public-by-default: clerkMiddleware only attaches auth context; it gates nothing.
// /api/progress does its own `auth()` check and returns empty for signed-out users,
// so signed-out browsing and static /data/*.json fetches are never blocked.
const withClerk = clerkMiddleware();

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  // Companies upstream has renamed keep their old URLs alive.
  const target = resolveLegacyPath(request.nextUrl.pathname);
  if (target) {
    const url = request.nextUrl.clone();
    url.pathname = target;
    return NextResponse.redirect(url, 308);
  }

  return withClerk(request, event);
}

export const config = {
  matcher: [
    // Run on everything except Next internals and static assets (incl. .json data files).
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|txt|xml|webmanifest)).*)",
    // Always run on API routes.
    "/(api|trpc)(.*)",
  ],
};
