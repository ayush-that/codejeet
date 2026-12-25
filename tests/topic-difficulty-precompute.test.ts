// Runs from an empty cwd so lib/pseo-data can only reach data through the ASSETS
// binding, which records every file a read asks for. No build-data output needed.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { buildDifficultyProfiles, buildTopicProfiles } from "../scripts/build-data";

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

function row(slug: string, company: string, title = slug) {
  return {
    slug,
    title,
    difficulty: "Easy" as const,
    company,
    topics: ["Array"],
    "Acceptance %": "50.0%",
  };
}

describe("topic and difficulty builders", () => {
  const slugs = Array.from({ length: 205 }, (_, i) => `q${i}`);
  // q3 and q1 tie on two companies each, and q1 appears first in the data.
  const rows = [
    ...slugs.map((slug) => row(slug, "acme")),
    row("q3", "globex", "later title"),
    row("q1", "globex", "later title"),
    row("q1", "globex"),
    ...Array.from({ length: 15 }, (_, i) => row("q0", `co${i}`)),
  ];

  it("keeps the topic total while listing the first 100 unique questions", () => {
    const { array } = buildTopicProfiles(rows);

    assert.equal(array.questionCount, 205);
    assert.deepEqual(
      array.questions.map((q) => q.slug),
      slugs.slice(0, 100)
    );
    assert.deepEqual(array.questions[1], {
      slug: "q1",
      title: "q1",
      difficulty: "Easy",
      acceptance: "50.0%",
    });
  });

  it("ranks difficulty questions by company count and caps at 200", () => {
    const { easy } = buildDifficultyProfiles(rows, { acme: { displayName: "Acme Inc" } });

    assert.equal(easy.totalQuestions, 205);
    assert.deepEqual(
      easy.questions.map((q) => q.slug),
      ["q0", "q1", "q3", "q2", ...slugs.slice(4, 200)]
    );
    assert.deepEqual(easy.questions[1], {
      slug: "q1",
      title: "q1",
      difficulty: "Easy",
      acceptance: "50.0%",
      companyCount: 2,
    });
    assert.deepEqual(easy.topCompanies, [
      { slug: "acme", name: "Acme Inc", count: 205 },
      { slug: "globex", name: "globex", count: 3 },
      ...Array.from({ length: 13 }, (_, i) => ({ slug: `co${i}`, name: `co${i}`, count: 1 })),
    ]);
  });
});
