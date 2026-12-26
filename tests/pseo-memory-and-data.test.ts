import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { compareShardId } from "../lib/compare";
import { slimScrapedProblem } from "../scripts/build-data";

const originalCwd = process.cwd();
const emptyCwd = fs.mkdtempSync(path.join(os.tmpdir(), "codejeet-pseo-mem-"));

let getCompanyProfile: (typeof import("../lib/pseo-data"))["getCompanyProfile"];
let getComparisonPair: (typeof import("../lib/pseo-data"))["getComparisonPair"];
let MAX_CACHED_COMPARE_SHARDS: (typeof import("../lib/pseo-data"))["MAX_CACHED_COMPARE_SHARDS"];

before(async () => {
  process.chdir(emptyCwd);
  ({ getCompanyProfile, getComparisonPair, MAX_CACHED_COMPARE_SHARDS } =
    await import("../lib/pseo-data"));
});

after(() => {
  delete (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")];
  process.chdir(originalCwd);
  fs.rmSync(emptyCwd, { recursive: true, force: true });
});

describe("slimScrapedProblem", () => {
  it("drops unused markdown/examples/constraints and keeps a 301-char question excerpt", () => {
    const longQuestion = "a".repeat(500);
    const slim = slimScrapedProblem({
      id: "1",
      title: "Two Sum",
      slug: "two-sum",
      difficulty: "Easy",
      category: "Algorithms",
      content_html: "<p>Given an array</p>",
      content_markdown: "Given an array",
      question: longQuestion,
      examples: "Example 1",
      constraints: "1 <= n <= 10^4",
      topics: ["Array"],
      total_accepted: 100,
      total_submissions: 200,
      acceptance_rate: "50.0%",
      similar_questions: [],
      hints: ["Use a hash map"],
    });

    assert.equal("content_markdown" in slim, false);
    assert.equal("examples" in slim, false);
    assert.equal("constraints" in slim, false);
    assert.equal(slim.content_html, "<p>Given an array</p>");
    assert.equal(slim.hints[0], "Use a hash map");
    assert.equal(slim.question.length, 301);
  });
});

describe("bounded server memory in lib/pseo-data", () => {
  it("does not retain per-company JSON in process memory across calls", async () => {
    let calls = 0;
    (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")] = {
      env: {
        ASSETS: {
          fetch: async () => {
            calls++;
            return new Response(
              JSON.stringify({ slug: "google", displayName: "Google", questions: [] }),
              { headers: { "content-type": "application/json" } }
            );
          },
        },
      },
    };

    const a = await getCompanyProfile("google");
    const b = await getCompanyProfile("google");
    assert.equal(a?.displayName, "Google");
    assert.equal(b?.displayName, "Google");
    assert.equal(calls, 2);
  });

  it("evicts least-recently-used compare shards once MAX_CACHED_COMPARE_SHARDS is exceeded", async () => {
    // Pick distinct pairs that hash to three different shards.
    const shardPairs: { pair: string; shard: number }[] = [];
    const seenShards = new Set<number>();
    for (let i = 0; shardPairs.length < MAX_CACHED_COMPARE_SHARDS + 1; i++) {
      const pair = `c${i}-vs-z${i}`;
      const shard = compareShardId(pair);
      if (!seenShards.has(shard)) {
        seenShards.add(shard);
        shardPairs.push({ pair, shard });
      }
    }

    const fetched: string[] = [];
    (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")] = {
      env: {
        ASSETS: {
          fetch: async (url: URL) => {
            fetched.push(url.pathname);
            const match = shardPairs.find((s) => url.pathname.endsWith(`/${s.shard}.json`));
            const body = match ? { [match.pair]: { pair: match.pair, sharedCount: 5 } } : {};
            return new Response(JSON.stringify(body), {
              headers: { "content-type": "application/json" },
            });
          },
        },
      },
    };

    // Load shards 0..MAX-1 (filling cache), touch shard 0 again (cache hit), then load shard MAX (evicts shard 1).
    for (let i = 0; i < MAX_CACHED_COMPARE_SHARDS; i++) {
      await getComparisonPair(shardPairs[i].pair);
    }
    const afterFill = fetched.length;
    await getComparisonPair(shardPairs[0].pair);
    assert.equal(fetched.length, afterFill, "warm shard 0 should hit LRU cache");

    await getComparisonPair(shardPairs[MAX_CACHED_COMPARE_SHARDS].pair);
    assert.equal(fetched.length, afterFill + 1);

    // Shard 0 stayed hot; shard 1 was LRU and must be refetched.
    await getComparisonPair(shardPairs[0].pair);
    assert.equal(fetched.length, afterFill + 1, "recently used shard 0 should remain cached");
    await getComparisonPair(shardPairs[1].pair);
    assert.equal(fetched.length, afterFill + 2, "evicted shard 1 should be refetched");
  });
});
