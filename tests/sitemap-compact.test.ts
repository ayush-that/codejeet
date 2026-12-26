import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { SITEMAP_ENTRIES, type SitemapEntry } from "../lib/sitemap/generated";

const source = fs.readFileSync("lib/sitemap/generated.ts", "utf8");
const packed = source.match(/const PACKED_SITEMAP_ENTRIES = `([\s\S]*?)`;\n/)?.[1];

function decodePacked(rows: string): SitemapEntry[] {
  const frequencies = ["daily", "weekly", "monthly"] as const;
  return rows.split("\n").map((row) => {
    const [path, priority, frequencyId] = row.split("\t");
    return {
      path,
      priority: Number(priority),
      changeFrequency: frequencies[Number(frequencyId) as 0 | 1 | 2],
    };
  });
}

describe("compact sitemap generated data", () => {
  it("round-trips every packed row into the exported entries", () => {
    assert.ok(packed);
    assert.deepEqual(SITEMAP_ENTRIES, decodePacked(packed));
    assert.ok(SITEMAP_ENTRIES.length > 8_000);
  });

  it("keeps entries deterministic, unique, and typed", () => {
    const paths = SITEMAP_ENTRIES.map((entry) => entry.path);
    assert.equal(new Set(paths).size, paths.length);
    assert.deepEqual(
      paths,
      [...paths].sort((a, b) => a.localeCompare(b))
    );

    for (const entry of SITEMAP_ENTRIES) {
      assert.ok(entry.path.startsWith("/"));
      assert.ok(Number.isFinite(entry.priority));
      assert.ok(["daily", "weekly", "monthly"].includes(entry.changeFrequency));
    }
  });

  it("preserves the complete changeFrequency mapping", () => {
    assert.ok(source.includes('["daily", "weekly", "monthly"]'));
  });
});
