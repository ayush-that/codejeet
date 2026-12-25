// The test runner gives each file its own process, which is what makes this
// possible: lib/pseo-data resolves public/data from process.cwd() when it is
// first imported, so chdir has to happen before that import to reproduce the
// worker, where public/ is only reachable through the ASSETS binding.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { compareShardId } from "../lib/compare";

const originalCwd = process.cwd();
const emptyCwd = fs.mkdtempSync(path.join(os.tmpdir(), "codejeet-no-fs-"));

// Imported lazily and only after the chdir, so the module is first evaluated with
// the empty directory as its cwd. A top-level import would run too early, and
// top-level await is unavailable here because the package is CommonJS.
let getComparisonPair: (typeof import("../lib/pseo-data"))["getComparisonPair"];

before(async () => {
  process.chdir(emptyCwd);
  ({ getComparisonPair } = await import("../lib/pseo-data"));
});

after(() => {
  delete (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")];
  process.chdir(originalCwd);
  fs.rmSync(emptyCwd, { recursive: true, force: true });
});

function useAssets(rows: Record<string, unknown>, requested: string[]) {
  (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")] = {
    env: {
      ASSETS: {
        fetch: async (url: URL) => {
          requested.push(url.pathname);
          return new Response(JSON.stringify(rows), {
            headers: { "content-type": "application/json" },
          });
        },
      },
    },
  };
}

describe("compare shards without a filesystem", () => {
  it("reads a comparison row from its shard on the ASSETS binding", async () => {
    const requested: string[] = [];
    const pair = "alpha-vs-zeta";
    useAssets({ [pair]: { pair, sharedCount: 9 } }, requested);

    const row = await getComparisonPair(pair);

    assert.equal(row?.sharedCount, 9);
    assert.deepEqual(requested, [`/data/compare-shards/${compareShardId(pair)}.json`]);
  });

  it("returns null for an inherited object key instead of matching it", async () => {
    const requested: string[] = [];
    useAssets({}, requested);

    const row = await getComparisonPair("constructor");

    assert.equal(row, null);
    assert.deepEqual(requested, [`/data/compare-shards/${compareShardId("constructor")}.json`]);
  });
});
