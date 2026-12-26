import assert from "node:assert/strict";
import fs from "node:fs";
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

describe("buildBlogRelatedIndex", () => {
  it("keeps the exact first posts per category in index order", () => {
    const index = [
      entry("a1", "tips"),
      entry("b1", "dsa-patterns"),
      entry("a2", "tips"),
      entry("a3", "tips"),
      entry("a4", "tips"),
      entry("a5", "tips"),
      entry("b2", "dsa-patterns"),
    ];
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
  it("falls back to the full index when blog-related.json is missing", async () => {
    const relatedPath = path.join(process.cwd(), "public", "data", "blog-related.json");
    const backupPath = `${relatedPath}.bak-test`;
    fs.renameSync(relatedPath, backupPath);
    try {
      const index = await getBlogIndex();
      const sample = index[0];
      const expected = index
        .filter((post) => post.slug !== sample.slug && post.category === sample.category)
        .slice(0, 3);
      const actual = await getRelatedBlogPosts(sample.slug, sample.category);
      assert.deepEqual(actual, expected);
    } finally {
      fs.renameSync(backupPath, relatedPath);
    }
  });

  it("matches the full-index scan for every category in the real data", async () => {
    const index = await getBlogIndex();
    const categories = [...new Set(index.map((post) => post.category))];
    assert.ok(categories.length >= 3);

    for (const category of categories) {
      const inCategory = index.filter((post) => post.category === category);
      for (const sample of inCategory.slice(0, 4)) {
        const expected = inCategory.filter((post) => post.slug !== sample.slug).slice(0, 3);
        const actual = await getRelatedBlogPosts(sample.slug, category);
        assert.deepEqual(actual, expected, `${category}/${sample.slug}`);
      }
    }
  });
});
