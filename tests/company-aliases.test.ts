import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { COMPANY_ALIASES, resolveLegacyPath } from "../lib/company-aliases";

describe("resolveLegacyPath", () => {
  it("redirects a renamed company page", () => {
    assert.equal(resolveLegacyPath("/company/snapchat"), "/company/snap");
    assert.equal(resolveLegacyPath("/company/kla-tencor"), "/company/kla");
    assert.equal(resolveLegacyPath("/company/snapchat/"), "/company/snap");
  });

  it("folds a filter page into the company page", () => {
    assert.equal(resolveLegacyPath("/company/snapchat/array"), "/company/snap");
    assert.equal(resolveLegacyPath("/company/veeva/hard"), "/company/veeva-systems");
  });

  it("keeps the social image on its own path", () => {
    assert.equal(
      resolveLegacyPath("/company/snapchat/opengraph-image"),
      "/company/snap/opengraph-image"
    );
  });

  it("redirects a comparison pair that names a renamed company", () => {
    assert.equal(resolveLegacyPath("/compare/snapchat-vs-wix"), "/company/snap");
    assert.equal(resolveLegacyPath("/compare/google-vs-snapchat"), "/company/snap");
    assert.equal(resolveLegacyPath("/compare/snap-vs-snapchat"), "/company/snap");
  });

  it("leaves current paths alone", () => {
    assert.equal(resolveLegacyPath("/company/snap"), null);
    assert.equal(resolveLegacyPath("/company/snap/array"), null);
    assert.equal(resolveLegacyPath("/compare/snap-vs-wix"), null);
    assert.equal(resolveLegacyPath("/compare/snap-vs-snap"), null);
    assert.equal(resolveLegacyPath("/companies"), null);
    assert.equal(resolveLegacyPath("/compare"), null);
    assert.equal(resolveLegacyPath("/blog/how-to-crack-citi-coding-interviews"), null);
    assert.equal(resolveLegacyPath("/"), null);
  });

  it("ignores a path that is not a company or comparison URL", () => {
    assert.equal(resolveLegacyPath("/topic/snapchat"), null);
    assert.equal(resolveLegacyPath("/company"), null);
    assert.equal(resolveLegacyPath("/compare/a-vs-b-vs-c"), null);
  });

  it("ignores slugs that only exist on Object.prototype", () => {
    assert.equal(resolveLegacyPath("/company/constructor"), null);
    assert.equal(resolveLegacyPath("/company/toString"), null);
    assert.equal(resolveLegacyPath("/company/__proto__"), null);
    assert.equal(resolveLegacyPath("/company/constructor/opengraph-image"), null);
    assert.equal(resolveLegacyPath("/compare/constructor-vs-wix"), null);
    assert.equal(resolveLegacyPath("/compare/snap-vs-toString"), null);
  });
});

describe("COMPANY_ALIASES", () => {
  const companiesDir = path.join(process.cwd(), "data", "companies");
  const published = new Set(
    readdirSync(companiesDir)
      .filter((file) => file.endsWith(".csv"))
      .map((file) => file.replace(/\.csv$/, ""))
  );

  it("points every alias at a company we publish", () => {
    for (const [legacy, canonical] of Object.entries(COMPANY_ALIASES)) {
      assert.ok(published.has(canonical), `${legacy} -> ${canonical} is not published`);
    }
  });

  it("has no alias for a company we still publish", () => {
    for (const legacy of Object.keys(COMPANY_ALIASES)) {
      assert.ok(!published.has(legacy), `${legacy} is still published, drop its alias`);
    }
  });
});
