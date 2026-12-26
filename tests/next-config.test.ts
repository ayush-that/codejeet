import assert from "node:assert/strict";
import { describe, it } from "node:test";
import nextConfig from "../next.config";

describe("next.config caching and output file tracing", () => {
  it("excludes build-time and public data trees from standalone output file tracing", () => {
    const excludes = nextConfig.outputFileTracingExcludes?.["/*"] ?? [];
    for (const pattern of ["./public/data/**", "./data/**", "./content/**"]) {
      assert.ok(excludes.includes(pattern), `expected ${pattern} in outputFileTracingExcludes`);
    }
  });

  it("bounds optimized image cache lifetimes", () => {
    assert.equal(nextConfig.images?.minimumCacheTTL, 2592000);
  });

  it("emits long-lived CDN cache headers for static assets and data files", async () => {
    const headerRules = (await nextConfig.headers?.()) ?? [];
    const bySource = new Map(headerRules.map((rule) => [rule.source, rule.headers]));

    const dataCache = bySource
      .get("/data/:path*")
      ?.find((h) => h.key.toLowerCase() === "cache-control")?.value;
    assert.ok(dataCache?.includes("s-maxage=86400"));

    const sysDesignCache = bySource
      .get("/system-design/:path*")
      ?.find((h) => h.key.toLowerCase() === "cache-control")?.value;
    assert.ok(sysDesignCache?.includes("s-maxage=604800"));
    assert.ok(sysDesignCache?.includes("stale-while-revalidate=86400"));

    const brandRule = headerRules.find((rule) => rule.source.includes("og-image"));
    const brandCache = brandRule?.headers.find(
      (h) => h.key.toLowerCase() === "cache-control"
    )?.value;
    assert.ok(brandCache?.includes("s-maxage=604800"));

    const alternatives = brandRule?.source.match(/^\/:asset\((.*)\)$/)?.[1];
    assert.ok(alternatives);
    const brandPathPattern = new RegExp(`^/(?:${alternatives})$`);
    for (const path of ["/icon.png", "/apple-icon.png", "/logo.png"]) {
      assert.match(path, brandPathPattern);
    }
  });
});
