import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COMPARE_PAIRS_PER_PAGE,
  comparePageCount,
  comparePagePath,
  comparePairsForPage,
  parseComparePage,
} from "../lib/compare-pagination";

describe("comparePageCount", () => {
  it("uses one page through the exact page-size boundary", () => {
    assert.equal(comparePageCount(0), 1);
    assert.equal(comparePageCount(1), 1);
    assert.equal(comparePageCount(100), 1);
    assert.equal(comparePageCount(101), 2);
    assert.equal(comparePageCount(3867), 39);
  });
});

describe("parseComparePage", () => {
  it("accepts only canonical in-range page numbers after the first page", () => {
    assert.equal(parseComparePage("2", 39), 2);
    assert.equal(parseComparePage("39", 39), 39);
    assert.equal(parseComparePage("1", 39), null);
    assert.equal(parseComparePage("40", 39), null);
    assert.equal(parseComparePage("2", 1), null);
    assert.equal(parseComparePage("0", 39), null);
    assert.equal(parseComparePage("02", 39), null);
    assert.equal(parseComparePage("abc", 39), null);
    assert.equal(parseComparePage("-2", 39), null);
    assert.equal(parseComparePage("2.5", 39), null);
  });
});

describe("comparePairsForPage", () => {
  it("slices the requested page without dropping the final partial page", () => {
    const pairs = Array.from({ length: 101 }, (_, index) => index + 1);

    assert.equal(COMPARE_PAIRS_PER_PAGE, 100);
    assert.equal(comparePairsForPage(pairs, 1).length, 100);
    assert.deepEqual(comparePairsForPage(pairs, 1)[0], 1);
    assert.deepEqual(comparePairsForPage(pairs, 1)[99], 100);
    assert.deepEqual(comparePairsForPage(pairs, 2), [101]);
    assert.deepEqual(comparePairsForPage(pairs, 3), []);
  });
});

describe("comparePagePath", () => {
  it("keeps page one at /compare and later pages under /compare/page", () => {
    assert.equal(comparePagePath(1), "/compare");
    assert.equal(comparePagePath(2), "/compare/page/2");
  });
});
