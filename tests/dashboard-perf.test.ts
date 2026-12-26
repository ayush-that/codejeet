import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import React from "react";
import { renderToString } from "react-dom/server";
import TopicDropdown from "../components/TopicDropdown";
import { decodeDashboardPayload, type DashboardIndex } from "../lib/dashboard/decode";
import { encodeDashboardData, type SourceQuestion } from "../lib/dashboard/encode";
import {
  computeStats,
  computeStatsFromIndex,
  indexUniqueProblems,
  type Stats,
} from "../lib/dashboard/query";

function q(overrides: Partial<SourceQuestion> = {}): SourceQuestion {
  return {
    slug: "two-sum",
    title: "Two Sum",
    difficulty: "Easy",
    company: "google",
    topics: ["Array"],
    Topics: "Array",
    "Acceptance %": "54.3%",
    "Frequency %": "100.0%",
    "Is Premium": "N",
    timeframes: ["all"],
    ...overrides,
  };
}

const index = decodeDashboardPayload(
  encodeDashboardData([
    q(),
    q({ company: "amazon" }),
    q({ company: "meta", slug: "three-sum", title: "3Sum", difficulty: "Medium" }),
    q({ company: "google", slug: "lru-cache", title: "LRU Cache", difficulty: "Hard" }),
  ])
);

function referenceStats(
  dashboard: DashboardIndex,
  linkIndexes: readonly number[],
  solved: Record<string, boolean>
): Stats {
  const seen = new Set<string>();
  const stats: Stats = {
    total: 0,
    totalSolved: 0,
    easy: 0,
    easySolved: 0,
    medium: 0,
    mediumSolved: 0,
    hard: 0,
    hardSolved: 0,
  };

  for (const linkIndex of linkIndexes) {
    const [slug, , difficulty] = dashboard.problems[dashboard.links[linkIndex][0]];
    if (seen.has(slug)) continue;
    seen.add(slug);
    const isSolved = solved[slug] === true;
    stats.total++;
    if (isSolved) stats.totalSolved++;
    if (difficulty === 0) {
      stats.easy++;
      if (isSolved) stats.easySolved++;
    } else if (difficulty === 1) {
      stats.medium++;
      if (isSolved) stats.mediumSolved++;
    } else {
      stats.hard++;
      if (isSolved) stats.hardSolved++;
    }
  }
  return stats;
}

describe("indexed dashboard stats", () => {
  const cases: Array<[string, readonly number[], Record<string, boolean>]> = [
    ["empty", [], {}],
    ["all rows with duplicate slugs", [0, 1, 2, 3], {}],
    ["filtered rows", [1, 3], { "two-sum": true }],
    ["toggled solved rows", [0, 1, 2, 3], { "two-sum": true, "lru-cache": true }],
    ["unknown solved slugs", [0, 1, 2, 3], { missing: true, "three-sum": false }],
  ];

  for (const [name, linkIndexes, solved] of cases) {
    it(`matches the reference scan for ${name}`, () => {
      const unique = indexUniqueProblems(index, linkIndexes);
      assert.deepEqual(
        computeStatsFromIndex(unique, solved),
        referenceStats(index, linkIndexes, solved)
      );
      assert.deepEqual(
        computeStats(index, linkIndexes, solved),
        referenceStats(index, linkIndexes, solved)
      );
    });
  }

  it("deduplicates links by slug and precomputes difficulty totals", () => {
    const unique = indexUniqueProblems(index, [0, 1, 2, 3]);
    assert.deepEqual(unique.slugs, ["two-sum", "three-sum", "lru-cache"]);
    assert.ok(unique.difficulties instanceof Uint8Array);
    assert.equal(unique.total, 3);
    assert.equal(unique.easy, 1);
    assert.equal(unique.medium, 1);
    assert.equal(unique.hard, 1);
  });
});

describe("dashboard preload", () => {
  it("preloads the dashboard JSON as a same-origin fetch during SSR", () => {
    const source = readFileSync(new URL("../app/dashboard/page.tsx", import.meta.url), "utf8");
    assert.match(source, /import \{ preload \} from "react-dom";/);
    assert.match(
      source,
      /preload\("\/data\/dashboard\.json", \{ as: "fetch", crossOrigin: "anonymous" \}\);/
    );
  });
});

describe("TopicDropdown closed rendering", () => {
  it("does not emit command options while closed", () => {
    const html = renderToString(
      React.createElement(TopicDropdown, {
        options: ["Array", "Hash Table"],
        selectedOptions: [],
        setSelectedOptions: () => {},
        placeholder: "Topics",
      })
    );
    assert.equal(html.includes("Array"), false);
    assert.equal(html.includes("Hash Table"), false);
  });

  it("gates the command tree on the popover open state", () => {
    const source = readFileSync(
      new URL("../components/TopicDropdownMenu.tsx", import.meta.url),
      "utf8"
    );
    const gatePosition = source.indexOf("{open && (");
    const commandPosition = source.indexOf("<Command id={commandId}>");
    assert.ok(gatePosition >= 0);
    assert.ok(commandPosition >= 0);
    assert.ok(gatePosition < commandPosition);
  });
});
