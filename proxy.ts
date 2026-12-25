import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { resolveLegacyPath } from "@/lib/company-aliases";

// Public-by-default: clerkMiddleware only attaches auth context for routes that
// call server-side `auth()` (/api/notes, /api/progress) or handle Clerk
// handshake redirects (`?__clerk_handshake`). Static pages and /api/ads bypass
// middleware completely.
const withClerk = clerkMiddleware();

function needsClerkAuth(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  return (
    pathname === "/api/notes" ||
    pathname.startsWith("/api/notes/") ||
    pathname === "/api/progress" ||
    pathname.startsWith("/api/progress/") ||
    searchParams.has("__clerk_handshake")
  );
}

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  // Companies upstream has renamed keep their old URLs alive.
  const target = resolveLegacyPath(request.nextUrl.pathname);
  if (target) {
    const url = request.nextUrl.clone();
    url.pathname = target;
    return NextResponse.redirect(url, 308);
  }

  if (needsClerkAuth(request)) {
    return withClerk(request, event);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/company/:path+",
    "/compare/:path+",
    "/api/notes",
    "/api/notes/:path*",
    "/api/progress",
    "/api/progress/:path*",
    {
      source: "/((?!_next).*)",
      has: [{ type: "query", key: "__clerk_handshake" }],
    },
  ],
};
