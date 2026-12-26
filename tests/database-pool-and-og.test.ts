import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { DATABASE_POOL_CONFIG } from "../lib/database";
import { loadProblemWithCompanies } from "../lib/problem-metadata";
import type { ScrapedProblem } from "../lib/pseo-data";

const problem: ScrapedProblem = {
  id: "1",
  slug: "two-sum",
  title: "Two Sum",
  difficulty: "Easy",
  category: "algorithms",
  content_html: "",
  content_markdown: "",
  question: "",
  examples: "",
  constraints: "",
  topics: ["Array"],
  total_accepted: 100,
  total_submissions: 200,
  acceptance_rate: "50%",
  similar_questions: [],
  hints: [],
};

function flush(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe("database pool bounds", () => {
  it("bounds pool size, timeouts, and enables keepAlive", () => {
    assert.ok(DATABASE_POOL_CONFIG.max > 0 && DATABASE_POOL_CONFIG.max <= 100);
    assert.ok(DATABASE_POOL_CONFIG.idleTimeoutMillis > 0);
    assert.ok(DATABASE_POOL_CONFIG.connectionTimeoutMillis > 0);
    assert.ok(DATABASE_POOL_CONFIG.query_timeout > 0);
    assert.ok(DATABASE_POOL_CONFIG.statement_timeout > 0);
    assert.equal(DATABASE_POOL_CONFIG.keepAlive, true);

    const source = fs.readFileSync("lib/database.ts", "utf8");
    assert.ok(source.includes("new Pool({ connectionString, ...DATABASE_POOL_CONFIG })"));
  });
});

describe("loadProblemWithCompanies", () => {
  it("starts both loads before either resolves", async () => {
    const order: string[] = [];
    let resolveProblem!: (value: ScrapedProblem | null) => void;
    let resolveCompanies!: (value: Record<string, string[]>) => void;
    const loaded = loadProblemWithCompanies("two-sum", {
      loadProblem: () => {
        order.push("problem-start");
        return new Promise((resolve) => {
          resolveProblem = resolve;
        });
      },
      loadCompanies: () => {
        order.push("companies-start");
        return new Promise((resolve) => {
          resolveCompanies = resolve;
        });
      },
    });

    assert.deepEqual(order, ["problem-start", "companies-start"]);
    resolveProblem(problem);
    resolveCompanies({ "two-sum": ["google"] });
    const result = await loaded;
    assert.deepEqual(result, { problem, companies: ["google"] });
  });

  it("returns null for a missing problem even when companies reject", async () => {
    const result = await loadProblemWithCompanies("missing", {
      loadProblem: () => Promise.resolve(null),
      loadCompanies: () => Promise.reject(new Error("companies unavailable")),
    });
    assert.equal(result, null);
    await flush();
  });

  it("returns empty companies when the slug is absent from the map", async () => {
    const result = await loadProblemWithCompanies("two-sum", {
      loadProblem: () => Promise.resolve(problem),
      loadCompanies: () => Promise.resolve({ "other-problem": ["meta"] }),
    });
    assert.deepEqual(result, { problem, companies: [] });
  });

  it("propagates a companies rejection when the problem exists", async () => {
    await assert.rejects(
      loadProblemWithCompanies("two-sum", {
        loadProblem: () => Promise.resolve(problem),
        loadCompanies: () => Promise.reject(new Error("boom")),
      }),
      /boom/
    );
  });
});

describe("problem metadata call sites", () => {
  it("uses loadProblemWithCompanies in the page metadata and opengraph image", () => {
    for (const file of ["app/problem/[slug]/page.tsx", "app/problem/[slug]/opengraph-image.tsx"]) {
      const source = fs.readFileSync(file, "utf8");
      assert.ok(source.includes("loadProblemWithCompanies("), file);
    }
  });
});
