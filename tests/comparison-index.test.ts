import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildComparisonIndex } from "../scripts/build-data";
import { normalizeIndexableComparisons } from "../components/CompareIndexPage";
import { isCompareIndexable } from "../lib/compare";
import type { ComparisonIndexEntry } from "../lib/pseo-data";

function pair(pairName: string, sharedCount: number) {
  return {
    pair: pairName,
    companyA: { slug: "a", displayName: `A-${pairName}`, questionCount: 100 },
    companyB: { slug: "b", displayName: `B-${pairName}`, questionCount: 100 },
    sharedCount,
    uniqueToACount: 10,
    uniqueToBCount: 20,
  };
}

describe("buildComparisonIndex", () => {
  it("filters non-indexable pairs, sorts descending, and trims unused fields", () => {
    const index = buildComparisonIndex([
      pair("low-vs-pair", 0),
      pair("zebra-vs-yak", 50),
      pair("alpha-vs-beta", 50),
      pair("mid-vs-pair", 200),
    ]);

    assert.deepEqual(
      index.map((entry) => entry.pair),
      ["mid-vs-pair", "alpha-vs-beta", "zebra-vs-yak"]
    );
    for (const entry of index) {
      assert.deepEqual(Object.keys(entry.companyA), ["displayName"]);
      assert.deepEqual(Object.keys(entry.companyB), ["displayName"]);
      assert.ok(isCompareIndexable(entry.sharedCount), `${entry.pair} should be indexable`);
    }
    assert.equal(index[0].pair, "mid-vs-pair");
  });

  it("breaks shared count ties deterministically by pair name", () => {
    const index = buildComparisonIndex([pair("zzz-vs-aaa", 50), pair("aaa-vs-zzz", 50)]);
    assert.equal(index[0].pair, "aaa-vs-zzz");
    assert.equal(index[1].pair, "zzz-vs-aaa");
  });
});

describe("normalizeIndexableComparisons", () => {
  const sorted: ComparisonIndexEntry[] = [
    {
      pair: "a-vs-b",
      companyA: { displayName: "A" },
      companyB: { displayName: "B" },
      sharedCount: 300,
      uniqueToACount: 1,
      uniqueToBCount: 2,
    },
    {
      pair: "c-vs-d",
      companyA: { displayName: "C" },
      companyB: { displayName: "D" },
      sharedCount: 200,
      uniqueToACount: 1,
      uniqueToBCount: 2,
    },
  ];

  it("returns the same array reference for pre-sorted indexable input", () => {
    assert.equal(normalizeIndexableComparisons(sorted), sorted);
  });

  it("falls back to filter and sort for mixed or unsorted input", () => {
    const unsorted: ComparisonIndexEntry[] = [sorted[1], sorted[0]];
    const normalized = normalizeIndexableComparisons(unsorted);
    assert.notEqual(normalized, unsorted);
    assert.deepEqual(
      normalized.map((entry) => entry.pair),
      ["a-vs-b", "c-vs-d"]
    );

    const withNoise: ComparisonIndexEntry[] = [
      ...sorted,
      { ...sorted[0], pair: "noise-vs-pair", sharedCount: 0 },
    ];
    const filtered = normalizeIndexableComparisons(withNoise);
    assert.ok(filtered.every((entry) => isCompareIndexable(entry.sharedCount)));
  });
});
