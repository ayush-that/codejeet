// Runs from an empty cwd so lib/pseo-data can only reach data through the ASSETS
// binding, which records every file a read asks for. No build-data output needed.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";

const globals = globalThis as Record<symbol, unknown>;
const contextKey = Symbol.for("__cloudflare-context__");
const originalCwd = process.cwd();
const emptyCwd = fs.mkdtempSync(path.join(os.tmpdir(), "codejeet-no-fs-"));
const requested: string[] = [];

const fixtures: Record<string, unknown> = {
  "/data/topic-profiles.json": { array: { slug: "array", questions: [{ slug: "two-sum" }] } },
  "/data/difficulty-profiles.json": { easy: { level: "easy", totalQuestions: 1 } },
};

let pseoData: typeof import("../lib/pseo-data");

before(async () => {
  process.chdir(emptyCwd);
  globals[contextKey] = {
    env: {
      ASSETS: {
        fetch: async (url: URL) => {
          requested.push(url.pathname);
          const body = fixtures[url.pathname];
          return body ? new Response(JSON.stringify(body)) : new Response(null, { status: 404 });
        },
      },
    },
  };
  pseoData = await import("../lib/pseo-data");
});

after(() => {
  delete globals[contextKey];
  process.chdir(originalCwd);
  fs.rmSync(emptyCwd, { recursive: true, force: true });
});

describe("precomputed topic and difficulty pages", () => {
  it("reads only the precomputed profiles", async () => {
    const topic = await pseoData.getTopicProfile("array");
    const difficulty = await pseoData.getDifficultyProfile("easy");

    assert.equal(topic?.questions[0].slug, "two-sum");
    assert.equal(difficulty?.totalQuestions, 1);
    assert.deepEqual(requested, ["/data/topic-profiles.json", "/data/difficulty-profiles.json"]);
  });
});
