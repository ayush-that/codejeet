import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  buildBlogRelatedIndex,
  getBlogIndex,
  getRelatedBlogPosts,
  type BlogIndexEntry,
} from "../lib/blog-data";

const entry = (slug: string, category: string): BlogIndexEntry => ({
  slug,
  title: slug,
  description: slug,
  date: "2026-01-01",
  category,
});

function fixtureDir(files: Record<string, unknown>): {
  dir: string;
  cleanup: () => void;
} {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "blog-related-test-"));
  for (const [name, data] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), JSON.stringify(data));
  }
  return { dir, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

const index = [
  entry("a1", "tips"),
  entry("b1", "dsa-patterns"),
  entry("a2", "tips"),
  entry("a3", "tips"),
  entry("a4", "tips"),
  entry("a5", "tips"),
  entry("b2", "dsa-patterns"),
  entry("c1", "tiny"),
];

describe("buildBlogRelatedIndex", () => {
  it("keeps the exact first posts per category in index order", () => {
    const related = buildBlogRelatedIndex(index);
    assert.deepEqual(
      related.tips.map((post) => post.slug),
      ["a1", "a2", "a3", "a4"]
    );
    assert.deepEqual(
      related["dsa-patterns"].map((post) => post.slug),
      ["b1", "b2"]
    );
  });
});

describe("getRelatedBlogPosts", () => {
  it("reads only blog-related.json on the fast path, including a top-3 slug needing the 4th", async () => {
    // No blog-index.json in this fixture at all: any fallback read throws.
    const { dir, cleanup } = fixtureDir({ "blog-related.json": buildBlogRelatedIndex(index) });
    try {
      assert.deepEqual(
        (await getRelatedBlogPosts("a1", "tips", 3, dir)).map((post) => post.slug),
        ["a2", "a3", "a4"]
      );
      assert.deepEqual(
        (await getRelatedBlogPosts("a3", "tips", 3, dir)).map((post) => post.slug),
        ["a1", "a2", "a4"]
      );
      assert.deepEqual(
        (await getRelatedBlogPosts("a5", "tips", 3, dir)).map((post) => post.slug),
        ["a1", "a2", "a3"]
      );
    } finally {
      cleanup();
    }
  });

  it("serves small complete categories without reading blog-index.json", async () => {
    const { dir, cleanup } = fixtureDir({ "blog-related.json": buildBlogRelatedIndex(index) });
    try {
      assert.deepEqual(
        (await getRelatedBlogPosts("b1", "dsa-patterns", 3, dir)).map((post) => post.slug),
        ["b2"]
      );
      assert.deepEqual(await getRelatedBlogPosts("c1", "tiny", 3, dir), []);
    } finally {
      cleanup();
    }
  });

  it("falls back to blog-index.json when blog-related.json is missing", async () => {
    const { dir, cleanup } = fixtureDir({ "blog-index.json": index });
    try {
      assert.deepEqual(
        (await getRelatedBlogPosts("a2", "tips", 3, dir)).map((post) => post.slug),
        ["a1", "a3", "a4"]
      );
    } finally {
      cleanup();
    }
  });

  it("falls back when the cap cannot satisfy a larger limit", async () => {
    const { dir, cleanup } = fixtureDir({
      "blog-related.json": buildBlogRelatedIndex(index),
      "blog-index.json": index,
    });
    try {
      assert.deepEqual(
        (await getRelatedBlogPosts("a1", "tips", 4, dir)).map((post) => post.slug),
        ["a2", "a3", "a4", "a5"]
      );
    } finally {
      cleanup();
    }
  });

  it("matches the naive scan on the real generated data when present", async () => {
    const realIndex = path.join(process.cwd(), "public", "data", "blog-index.json");
    if (!fs.existsSync(realIndex)) {
      return;
    }
    const realRelated = path.join(process.cwd(), "public", "data", "blog-related.json");
    assert.ok(
      fs.existsSync(realRelated),
      "blog-index.json exists but blog-related.json is missing"
    );

    // Copy only blog-related.json into an isolated fixture: a missing or broken
    // prebuilt file cannot pass silently through the fallback, since there is
    // no blog-index.json to fall back to.
    const { dir, cleanup } = (() => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "blog-related-real-"));
      fs.copyFileSync(realRelated, path.join(dir, "blog-related.json"));
      return { dir, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
    })();
    try {
      const posts = await getBlogIndex();
      const categories = [...new Set(posts.map((post) => post.category))];
      for (const category of categories) {
        const inCategory = posts.filter((post) => post.category === category);
        for (const sample of inCategory.slice(0, 4)) {
          const expected = inCategory.filter((post) => post.slug !== sample.slug).slice(0, 3);
          const actual = await getRelatedBlogPosts(sample.slug, category, 3, dir);
          assert.deepEqual(actual, expected, `${category}/${sample.slug}`);
        }
      }
    } finally {
      cleanup();
    }
  });
});
