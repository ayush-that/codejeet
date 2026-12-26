import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, it } from "node:test";
import { SITEMAP_ENTRIES, type SitemapEntry } from "../lib/sitemap/generated";
import { renderSitemapModule } from "../scripts/build-sitemap";

const source = fs.readFileSync("lib/sitemap/generated.ts", "utf8");
const packed = source.match(/const PACKED_SITEMAP_ENTRIES = `([\s\S]*?)`;\n/)?.[1];

async function evaluateRenderedModule(entries: SitemapEntry[]): Promise<SitemapEntry[]> {
  const file = path.join(
    os.tmpdir(),
    `sitemap-module-${process.pid}-${Math.random().toString(36).slice(2)}.ts`
  );
  fs.writeFileSync(file, renderSitemapModule(entries));
  try {
    const renderedModule = (await import(pathToFileURL(file).href)) as {
      SITEMAP_ENTRIES: SitemapEntry[];
    };
    return renderedModule.SITEMAP_ENTRIES;
  } finally {
    fs.rmSync(file, { force: true });
  }
}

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
  it("round-trips all change frequencies through an evaluated rendered module", async () => {
    const entries: SitemapEntry[] = [
      { path: "/daily", priority: 1, changeFrequency: "daily" },
      { path: "/weekly", priority: 0.8, changeFrequency: "weekly" },
      { path: "/monthly", priority: 0.5, changeFrequency: "monthly" },
    ];

    assert.deepEqual(await evaluateRenderedModule(entries), entries);
  });

  it("decodes an empty entry list to an empty array", async () => {
    assert.deepEqual(await evaluateRenderedModule([]), []);
  });

  it("rejects unsafe path characters", () => {
    for (const character of ["\t", "\n", "\r", "`", "\\", "$"]) {
      assert.throws(
        () =>
          renderSitemapModule([
            { path: `/unsafe${character}path`, priority: 0.5, changeFrequency: "daily" },
          ]),
        /Unsafe packed sitemap path/
      );
    }
  });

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
