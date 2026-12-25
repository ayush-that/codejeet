import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { after, before, describe, it, mock } from "node:test";
import type { NextFetchEvent } from "next/server";

const fakeEvent = {
  waitUntil() {},
  passThroughOnException() {},
} as unknown as NextFetchEvent;

let prevPubKey: string | undefined;
let prevSecKey: string | undefined;

before(() => {
  if (!("AsyncLocalStorage" in globalThis)) {
    (globalThis as unknown as { AsyncLocalStorage: typeof AsyncLocalStorage }).AsyncLocalStorage =
      AsyncLocalStorage;
  }
  prevPubKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  prevSecKey = process.env.CLERK_SECRET_KEY;
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||= "pk_test_Y29kZWplZXQuY29tJA";
  process.env.CLERK_SECRET_KEY ||= "sk_test_1234567890abcdef";
});

after(() => {
  if (prevPubKey === undefined) delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  else process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = prevPubKey;
  if (prevSecKey === undefined) delete process.env.CLERK_SECRET_KEY;
  else process.env.CLERK_SECRET_KEY = prevSecKey;
});

describe("proxy matcher and routing", () => {
  it("skips public pages and public API routes while matching aliases, auth APIs, and Clerk handshakes", async () => {
    const { unstable_doesMiddlewareMatch } = await import("next/experimental/testing/server");
    const { config } = await import("../proxy");

    const skipped = [
      "/",
      "/dashboard",
      "/companies",
      "/compare",
      "/problem/two-sum",
      "/blog",
      "/blog/google-interview-questions",
      "/topic/array",
      "/difficulty/medium",
      "/system-design",
      "/system-design/scale-from-zero-to-millions-of-users",
      "/about",
      "/advertise",
      "/api/ads",
      "/api/health",
      "/api/ads/checkout",
      "/api/webhooks/dodo",
    ];
    for (const url of skipped) {
      assert.equal(
        unstable_doesMiddlewareMatch({ config, nextConfig: {}, url }),
        false,
        `expected proxy to skip ${url}`
      );
    }

    const matched = [
      "/company/google",
      "/company/snapchat",
      "/company/snapchat/opengraph-image",
      "/compare/google-vs-meta",
      "/compare/snapchat-vs-google",
      "/api/notes",
      "/api/notes/extra",
      "/api/progress",
      "/api/progress/extra",
      "/?__clerk_handshake=token",
      "/dashboard?__clerk_handshake=token",
    ];
    for (const url of matched) {
      assert.equal(
        unstable_doesMiddlewareMatch({ config, nextConfig: {}, url }),
        true,
        `expected proxy to match ${url}`
      );
    }
  });

  it("redirects legacy company aliases with 308 and skips Clerk on non-alias company routes", async () => {
    const { NextRequest } = await import("next/server");
    const { default: proxy } = await import("../proxy");

    const redirectRes = await proxy(
      new NextRequest("https://codejeet.com/company/snapchat"),
      fakeEvent
    );
    assert.ok(redirectRes);
    assert.equal(redirectRes.status, 308);
    assert.equal(redirectRes.headers.get("location"), "https://codejeet.com/company/snap");
    assert.equal(redirectRes.headers.get("x-clerk-auth-status"), null);

    const compareRedirect = await proxy(
      new NextRequest("https://codejeet.com/compare/snapchat-vs-google"),
      fakeEvent
    );
    assert.ok(compareRedirect);
    assert.equal(compareRedirect.status, 308);
    assert.equal(compareRedirect.headers.get("location"), "https://codejeet.com/company/snap");

    const passThrough = await proxy(
      new NextRequest("https://codejeet.com/company/google"),
      fakeEvent
    );
    assert.ok(passThrough);
    assert.equal(passThrough.status, 200);
    assert.equal(passThrough.headers.get("x-clerk-auth-status"), null);
    assert.equal(passThrough.headers.get("x-middleware-request-x-clerk-auth-status"), null);
  });

  it("invokes Clerk middleware on /api/notes, /api/progress, and __clerk_handshake requests", async () => {
    const { NextRequest } = await import("next/server");
    const { default: proxy } = await import("../proxy");

    for (const url of ["https://codejeet.com/api/notes", "https://codejeet.com/api/progress"]) {
      const res = await proxy(new NextRequest(url), fakeEvent);
      assert.ok(res);
      assert.ok(
        res.headers.has("x-clerk-auth-status") ||
          res.headers.has("x-middleware-request-x-clerk-auth-status"),
        `expected Clerk auth headers on ${url}`
      );
    }

    await assert.rejects(async () => {
      await proxy(
        new NextRequest("https://codejeet.com/dashboard?__clerk_handshake=test"),
        fakeEvent
      );
    }, /Handshake token verification failed/);
  });
});

describe("/api/ads edge cache headers", () => {
  it("emits shared-cache and stale-while-revalidate directives", async () => {
    const prevDatabaseUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    const errorMock = mock.method(console, "error", () => {});
    try {
      const { GET } = await import("../app/api/ads/route");
      const res = await GET();
      assert.equal(res.status, 200);
      assert.equal(
        res.headers.get("cache-control"),
        "public, max-age=30, s-maxage=30, stale-while-revalidate=300"
      );
      assert.equal(
        res.headers.get("cdn-cache-control"),
        "public, max-age=30, stale-while-revalidate=300"
      );
    } finally {
      errorMock.mock.restore();
      if (prevDatabaseUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = prevDatabaseUrl;
    }
  });
});
