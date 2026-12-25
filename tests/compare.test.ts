import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COMPARE_SHARD_COUNT,
  comparePairFromBlogSlug,
  comparePairSlug,
  compareShardId,
  isCompareIndexable,
  parseComparePair,
} from "../lib/compare";

describe("comparePairSlug", () => {
  it("orders slugs alphabetically", () => {
    assert.equal(comparePairSlug("google", "amazon"), "amazon-vs-google");
    assert.equal(comparePairSlug("amazon", "google"), "amazon-vs-google");
  });
});

describe("comparePairFromBlogSlug", () => {
  it("maps blog slugs to canonical compare pairs", () => {
    assert.equal(
      comparePairFromBlogSlug("google-vs-amazon-interview-comparison"),
      "amazon-vs-google"
    );
    assert.equal(
      comparePairFromBlogSlug("amazon-vs-google-interview-comparison"),
      "amazon-vs-google"
    );
    assert.equal(comparePairFromBlogSlug("how-to-crack-google"), null);
  });
});

describe("parseComparePair", () => {
  it("parses pair slugs", () => {
    assert.deepEqual(parseComparePair("amazon-vs-google"), {
      companyA: "amazon",
      companyB: "google",
    });
    assert.equal(parseComparePair("invalid"), null);
  });
});

describe("compareShardId", () => {
  it("is stable and spreads pairs across shards", () => {
    assert.equal(compareShardId("amazon-vs-google"), compareShardId("amazon-vs-google"));
    const ids = new Set(
      Array.from({ length: 40 }, (_, index) =>
        compareShardId(`company-${index}-vs-company-${index + 1}`)
      )
    );
    for (const id of ids) assert.ok(id >= 0 && id < COMPARE_SHARD_COUNT);
    assert.ok(ids.size >= 8);
  });
});

describe("isCompareIndexable", () => {
  it("requires minimum shared questions", () => {
    assert.equal(isCompareIndexable(2), false);
    assert.equal(isCompareIndexable(3), true);
  });
});
