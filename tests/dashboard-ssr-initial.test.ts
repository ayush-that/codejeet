import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it } from "node:test";
import { decodeDashboardPayload, toDisplayRow } from "../lib/dashboard/decode";
import { computeStats, filterLinks, sortLinks } from "../lib/dashboard/query";
import type { DashboardPayload } from "../lib/dashboard/schema";
import {
  buildDashboardInitialSnapshot,
  computeInitialSnapshotStats,
  getDashboardInitialSnapshot,
  type DashboardInitialSnapshot,
} from "../lib/dashboard/initial";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import LeetCodeDashboard from "../components/LeetCodeDashboard";

// Minimal app-router stand-in: every property is a no-op function, satisfying
// useRouter without a real navigation stack.
const mockRouter = new Proxy(
  {},
  {
    get: (target, prop) => {
      if (prop === "then") return undefined;
      if (!(prop in target)) (target as Record<PropertyKey, unknown>)[prop] = () => {};
      return (target as Record<PropertyKey, unknown>)[prop];
    },
  }
) as never;

function loadIndex() {
  const payload = JSON.parse(
    fs.readFileSync("public/data/dashboard.json", "utf8")
  ) as DashboardPayload;
  return decodeDashboardPayload(payload);
}

function renderDashboard(props: {
  loading?: boolean;
  error?: string | null;
  initialSnapshot?: DashboardInitialSnapshot | null;
}) {
  return renderToStaticMarkup(
    createElement(
      AppRouterContext.Provider,
      { value: mockRouter },
      createElement(
        SearchParamsContext.Provider,
        { value: new URLSearchParams() },
        createElement(LeetCodeDashboard, {
          index: null,
          loading: props.loading ?? false,
          error: props.error ?? null,
          onRetry: () => {},
          initialSnapshot: props.initialSnapshot ?? null,
        })
      )
    )
  );
}

describe("buildDashboardInitialSnapshot", () => {
  it("matches the client filter/sort/stats pipeline exactly", () => {
    const index = loadIndex();
    const snapshot = buildDashboardInitialSnapshot(index);

    const filtered = filterLinks(index, {
      search: "",
      difficulties: [],
      topics: [],
      timeframe: "all",
      premium: "free",
    });
    const sorted = sortLinks(index, filtered, "desc", null);
    const stats = computeStats(index, filtered, {});

    assert.equal(snapshot.totalFiltered, filtered.length);
    assert.equal(snapshot.stats.total, stats.total);
    assert.equal(snapshot.stats.easy, stats.easy);
    assert.equal(snapshot.stats.medium, stats.medium);
    assert.equal(snapshot.stats.hard, stats.hard);
    assert.deepEqual(snapshot.topics, index.topics);
    assert.equal(snapshot.rows.length, 10);

    const expected = sorted.slice(0, 10).map((i) => toDisplayRow(index, i));
    assert.deepEqual(snapshot.rows, expected);
  });

  it("produces rows sorted by frequency descending", () => {
    const index = loadIndex();
    const snapshot = buildDashboardInitialSnapshot(index);
    const frequencies = snapshot.rows.map((row) => parseFloat(row.frequency));
    for (let i = 1; i < frequencies.length; i++) {
      assert.ok(frequencies[i - 1] >= frequencies[i], "rows not frequency-descending");
    }
  });
});

describe("getDashboardInitialSnapshot", () => {
  it("reads the generated payload when present", async () => {
    if (!fs.existsSync("public/data/dashboard.json")) return;
    const snapshot = await getDashboardInitialSnapshot();
    assert.ok(snapshot, "snapshot missing despite dashboard.json");
    assert.equal(snapshot.rows.length, 10);
    assert.ok(snapshot.totalFiltered > 0);
  });

  it("falls back to the ASSETS binding without a local file", async () => {
    const globals = globalThis as Record<symbol, unknown>;
    const contextKey = Symbol.for("__cloudflare-context__");
    const previous = globals[contextKey];
    const payload = JSON.parse(fs.readFileSync("public/data/dashboard.json", "utf8"));
    let assetFetches = 0;
    globals[contextKey] = {
      env: {
        ASSETS: {
          fetch: async (url: URL) => {
            if (!url.pathname.endsWith("/data/dashboard.json")) {
              return new Response(null, { status: 404 });
            }
            assetFetches++;
            return new Response(JSON.stringify(payload), {
              headers: { "content-type": "application/json" },
            });
          },
        },
      },
    };
    const originalCwd = process.cwd();
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), "codejeet-dash-ssr-"));
    try {
      process.chdir(emptyDir);
      const snapshot = await getDashboardInitialSnapshot();
      assert.ok(snapshot, "no snapshot from the ASSETS fallback");
      assert.equal(snapshot.rows.length, 10);
      assert.equal(assetFetches, 1, "ASSETS binding was never queried");
    } finally {
      process.chdir(originalCwd);
      fs.rmSync(emptyDir, { recursive: true, force: true });
      if (previous === undefined) delete globals[contextKey];
      else globals[contextKey] = previous;
    }
  });

  it("returns null when neither filesystem nor ASSETS has the payload", async () => {
    const originalCwd = process.cwd();
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), "codejeet-dash-miss-"));
    try {
      process.chdir(emptyDir);
      const snapshot = await getDashboardInitialSnapshot();
      assert.equal(snapshot, null);
    } finally {
      process.chdir(originalCwd);
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  });
});

describe("LeetCodeDashboard SSR with initial snapshot", () => {
  const index = loadIndex();
  const snapshot = buildDashboardInitialSnapshot(index);

  it("renders real rows, real stats and no skeletons while loading", () => {
    const html = renderDashboard({ loading: true, initialSnapshot: snapshot });
    assert.equal((html.match(/animate-pulse/g) || []).length, 0, "skeletons rendered");
    for (const row of snapshot.rows) {
      assert.ok(html.includes(row.title), `missing row title ${row.title}`);
    }
    assert.ok(html.includes(`/ ${snapshot.stats.total}`), "real total missing");
    assert.equal((html.match(/\/ 0</g) || []).length, 0, "zero-total stats rendered");
    assert.ok(html.includes(`/ ${snapshot.stats.easy}`), "real easy total missing");
    assert.match(html, new RegExp(`1 / ${Math.max(1, Math.ceil(snapshot.totalFiltered / 10))}`));
  });

  it("still renders skeletons without a snapshot", () => {
    const html = renderDashboard({ loading: true, initialSnapshot: null });
    assert.ok((html.match(/animate-pulse/g) || []).length > 0, "skeletons missing");
  });

  it("never hides errors behind the snapshot", () => {
    const html = renderDashboard({ loading: false, error: "boom", initialSnapshot: snapshot });
    assert.match(html, /role="alert"/);
    assert.match(html, /Retry/);
    assert.match(html, /boom/);
  });
});

describe("computeInitialSnapshotStats", () => {
  const index = loadIndex();
  const snapshot = buildDashboardInitialSnapshot(index);

  it("returns zero solved counts and no pending state for empty progress", () => {
    const result = computeInitialSnapshotStats(snapshot, {});
    assert.equal(result.solvedPending, false);
    assert.equal(result.stats.totalSolved, 0);
    assert.equal(result.stats.easySolved, 0);
    assert.equal(result.stats.mediumSolved, 0);
    assert.equal(result.stats.hardSolved, 0);
    assert.equal(result.stats.total, snapshot.stats.total);
    assert.equal(result.stats.easy, snapshot.stats.easy);
    assert.equal(result.stats.medium, snapshot.stats.medium);
    assert.equal(result.stats.hard, snapshot.stats.hard);
  });

  it("counts checked row slugs by difficulty and ignores false entries", () => {
    const [first, second] = snapshot.rows;
    const result = computeInitialSnapshotStats(snapshot, {
      [first.slug]: true,
      [second.slug]: true,
      [snapshot.rows[2].slug]: false,
    });
    assert.equal(result.solvedPending, false);
    assert.equal(result.stats.totalSolved, 2);
    const byDifficulty = { Easy: 0, Medium: 0, Hard: 0 };
    byDifficulty[first.difficulty]++;
    byDifficulty[second.difficulty]++;
    assert.equal(result.stats.easySolved, byDifficulty.Easy);
    assert.equal(result.stats.mediumSolved, byDifficulty.Medium);
    assert.equal(result.stats.hardSolved, byDifficulty.Hard);
  });

  it("counts a duplicated slug once via its row difficulty", () => {
    const row = snapshot.rows[0];
    const duplicated = {
      ...snapshot,
      rows: [row, { ...row, company: "Other Company" }, ...snapshot.rows.slice(1)],
    };
    const result = computeInitialSnapshotStats(duplicated, { [row.slug]: true });
    assert.equal(result.solvedPending, false);
    assert.equal(result.stats.totalSolved, 1);
  });

  it("reports pending when a checked slug is outside the snapshot rows", () => {
    const result = computeInitialSnapshotStats(snapshot, { "definitely-not-a-row-slug": true });
    assert.equal(result.solvedPending, true);
    assert.equal(result.stats.totalSolved, 0);
    assert.equal(result.stats.total, snapshot.stats.total);
  });
});
