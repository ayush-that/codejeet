import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { DATABASE_POOL_CONFIG } from "../lib/database";

describe("database pool bounds and parallel problem metadata", () => {
  it("bounds pool size, idle time, connection time, and statement time", () => {
    assert.ok(DATABASE_POOL_CONFIG.max > 0 && DATABASE_POOL_CONFIG.max <= 100);
    assert.ok(DATABASE_POOL_CONFIG.idleTimeoutMillis > 0);
    assert.ok(DATABASE_POOL_CONFIG.connectionTimeoutMillis > 0);
    assert.ok(DATABASE_POOL_CONFIG.statement_timeout > 0);

    const source = fs.readFileSync("lib/database.ts", "utf8");
    assert.ok(source.includes("new Pool({ connectionString, ...DATABASE_POOL_CONFIG })"));
  });

  it("parallelizes problem and company lookups in metadata generation", () => {
    const source = fs.readFileSync("app/problem/[slug]/page.tsx", "utf8");
    const metadata = source.slice(source.indexOf("generateMetadata"));
    assert.ok(
      metadata.includes(
        "const [problem, companiesMap] = await Promise.all([getProblem(slug), getProblemCompanies()]);"
      )
    );
    const parallelPosition = metadata.indexOf(
      "Promise.all([getProblem(slug), getProblemCompanies()])"
    );
    const notFoundPosition = metadata.indexOf('return { title: "Problem Not Found" }');
    assert.ok(parallelPosition >= 0 && parallelPosition < notFoundPosition);
  });

  it("parallelizes problem and company lookups in the opengraph image", () => {
    const source = fs.readFileSync("app/problem/[slug]/opengraph-image.tsx", "utf8");
    assert.ok(
      source.includes(
        "const [problem, companiesMap] = await Promise.all([getProblem(slug), getProblemCompanies()]);"
      )
    );
    const parallelPosition = source.indexOf(
      "Promise.all([getProblem(slug), getProblemCompanies()])"
    );
    const notFoundPosition = source.indexOf('return new Response("Not Found"');
    assert.ok(parallelPosition >= 0 && parallelPosition < notFoundPosition);
  });
});
