import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodeDashboardData, type SourceQuestion } from "../lib/dashboard/encode";
import { decodeDashboardPayload } from "../lib/dashboard/decode";
import { sortLinks, type SortOrder } from "../lib/dashboard/query";

function q(overrides: Partial<SourceQuestion> = {}): SourceQuestion {
  return {
    slug: "two-sum",
    title: "Two Sum",
    difficulty: "Easy",
    company: "google",
    topics: ["Array"],
    Topics: "Array",
    "Acceptance %": "54.3",
    "Frequency %": "100.0",
    "Is Premium": "N",
    timeframes: ["all"],
    ...overrides,
  };
}

function buildIndex(frequencies: number[]) {
  const rows = frequencies.map((frequency, i) =>
    q({
      slug: `p${i}`,
      title: `P${i}`,
      company: `c${i}`,
      "Frequency %": String(frequency),
      "Acceptance %": String(50 - i),
    })
  );
  return decodeDashboardPayload(encodeDashboardData(rows));
}

function legacySort(
  index: ReturnType<typeof buildIndex>,
  linkIndexes: readonly number[],
  frequency: SortOrder,
  acceptance: SortOrder
): number[] {
  const sorted = [...linkIndexes];
  sorted.sort((a, b) => {
    if (frequency) {
      const diff = index.links[a][2] - index.links[b][2];
      if (diff !== 0) return frequency === "asc" ? diff : -diff;
    }
    if (acceptance) {
      const left = index.problems[index.links[a][0]][3] ?? -1;
      const right = index.problems[index.links[b][0]][3] ?? -1;
      const diff = left - right;
      if (diff !== 0) return acceptance === "asc" ? diff : -diff;
    }
    return 0;
  });
  return sorted;
}

describe("sortLinks presorted fast path", () => {
  it("matches the full comparator sort for desc, asc, null, and combined orders", () => {
    const descIndex = buildIndex([100, 70, 40, 40, 10]);
    const all = [0, 1, 2, 3, 4];
    for (const [frequency, acceptance] of [
      ["desc", null],
      ["asc", null],
      [null, null],
      ["desc", "asc"],
      [null, "desc"],
    ] as const) {
      assert.deepEqual(
        sortLinks(descIndex, all, frequency, acceptance),
        legacySort(descIndex, all, frequency, acceptance),
        `${frequency}/${acceptance}`
      );
    }
  });

  it("takes the zero-comparator path on pre-sorted input without mutating it", () => {
    const descIndex = buildIndex([100, 70, 40, 10]);
    const ascIndex = buildIndex([10, 40, 70, 100]);
    const input = Object.freeze([0, 1, 2, 3]);

    const originalSort = Array.prototype.sort;
    let sortCalls = 0;
    Array.prototype.sort = function (this: unknown[], ...args) {
      sortCalls += 1;
      return originalSort.apply(this, args as []);
    } as typeof Array.prototype.sort;
    try {
      assert.deepEqual(sortLinks(descIndex, input, "desc", null), [0, 1, 2, 3]);
      assert.equal(sortCalls, 0, "pre-sorted desc must skip the comparator sort");

      assert.deepEqual(sortLinks(ascIndex, input, "asc", null), [0, 1, 2, 3]);
      assert.equal(sortCalls, 0, "pre-sorted asc must skip the comparator sort");

      sortLinks(descIndex, Object.freeze([3, 2, 1, 0]), "desc", null);
      assert.equal(sortCalls, 1, "unsorted input must fall back to the comparator sort");
    } finally {
      Array.prototype.sort = originalSort;
    }

    const output = sortLinks(descIndex, input, "desc", null);
    assert.notEqual(output, input, "output must be a copy, not the input array");
    assert.deepEqual([...input], [0, 1, 2, 3]);
  });

  it("sorts unsorted legacy input identically to the comparator sort", () => {
    const mixedIndex = buildIndex([40, 100, 10, 70]);
    const input = Object.freeze([0, 1, 2, 3]);
    assert.deepEqual(
      sortLinks(mixedIndex, input, "desc", null),
      legacySort(mixedIndex, input, "desc", null)
    );
    assert.deepEqual(
      sortLinks(mixedIndex, input, "asc", null),
      legacySort(mixedIndex, input, "asc", null)
    );
    assert.deepEqual([...input], [0, 1, 2, 3], "input must not be mutated");
  });

  it("falls back cleanly when a frequency is NaN", () => {
    const nanIndex = buildIndex([100, NaN, 40, 10]);
    const input = [0, 1, 2, 3];
    assert.deepEqual(
      sortLinks(nanIndex, input, "desc", null),
      legacySort(nanIndex, input, "desc", null)
    );
    assert.deepEqual(
      sortLinks(nanIndex, input, "asc", null),
      legacySort(nanIndex, input, "asc", null)
    );
  });

  it("keeps relative order of frequency ties stable like the comparator sort", () => {
    const tiedIndex = buildIndex([50, 50, 50]);
    assert.deepEqual(sortLinks(tiedIndex, [0, 1, 2], "desc", null), [0, 1, 2]);
  });
});
