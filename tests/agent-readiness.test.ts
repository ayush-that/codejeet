import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { LLMS_FULL_TXT, LLMS_TXT } from "../lib/agent-resources";
import { organizationJsonLd, softwareApplicationJsonLd } from "../lib/seo";
import { OG_IMAGE_PATH } from "../lib/site";
import sitemap from "../app/sitemap";
import { classifySitemapPath } from "../lib/sitemap/filters";
import { STATIC_TRUST_PAGES, TRUST_PAGES_LAST_MODIFIED } from "../lib/sitemap/static-pages";

const root = process.cwd();

describe("llms.txt", () => {
  it("matches the public llms.txt files", () => {
    const llms = readFileSync(path.join(root, "public/llms.txt"), "utf8");
    const full = readFileSync(path.join(root, "public/llms-full.txt"), "utf8");
    assert.equal(llms, LLMS_TXT);
    assert.equal(full, LLMS_FULL_TXT);
  });
});

describe("JSON-LD", () => {
  it("includes Organization contactPoint", () => {
    const org = organizationJsonLd();
    assert.equal(org["@type"], "Organization");
    assert.equal(org.contactPoint["@type"], "ContactPoint");
    assert.ok(org.contactPoint.email.includes("@"));
    assert.equal(org.contactPoint.contactType, "customer support");
  });

  it("includes SoftwareApplication offers", () => {
    const app = softwareApplicationJsonLd();
    assert.equal(app["@type"], "SoftwareApplication");
    assert.equal(app.offers["@type"], "Offer");
    assert.equal(app.offers.price, "0");
  });
});

describe("metadata contract", () => {
  it("ships a valid public/og-image.png", () => {
    const ogFile = path.join(root, "public", OG_IMAGE_PATH.replace(/^\//, ""));
    assert.equal(existsSync(ogFile), true, "public/og-image.png must exist");
    const bytes = readFileSync(ogFile);
    assert.ok(bytes.length > 1000, "og image should be a real asset");
    assert.equal(bytes[0], 0x89);
    assert.equal(bytes[1], 0x50);
    assert.equal(bytes[2], 0x4e);
    assert.equal(bytes[3], 0x47);
  });
});

describe("sitemap trust pages", () => {
  it("classifies legal routes as static", () => {
    assert.equal(classifySitemapPath("/about"), "static");
    assert.equal(classifySitemapPath("/contact"), "static");
    assert.equal(classifySitemapPath("/privacy"), "static");
    assert.equal(classifySitemapPath("/developers"), "static");
  });

  it("includes about, contact, privacy, and developers with an August lastModified", () => {
    const entries = sitemap();
    const byPath = new Map(
      entries.map((entry) => [new URL(entry.url).pathname, entry.lastModified])
    );
    for (const page of STATIC_TRUST_PAGES) {
      assert.equal(byPath.has(page.path), true, `sitemap missing ${page.path}`);
      const modified = byPath.get(page.path);
      assert.ok(modified instanceof Date, `${page.path} lastModified should be a Date`);
      assert.equal(
        (modified as Date).toISOString().slice(0, 10),
        TRUST_PAGES_LAST_MODIFIED.toISOString().slice(0, 10)
      );
    }
  });
});
