import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { ProblemLink } from "../components/seo/ProblemLink";

describe("ProblemLink prefetch policy", () => {
  const availableSlugs = new Set(["two-sum"]);

  it("disables viewport prefetching by default for internal problem routes", () => {
    const element = ProblemLink({ slug: "two-sum", availableSlugs, children: "Two Sum" });
    assert.equal(element.props.href, "/problem/two-sum");
    assert.equal(element.props.prefetch, false);
  });

  it("allows callers to opt into prefetching explicitly", () => {
    const element = ProblemLink({
      slug: "two-sum",
      availableSlugs,
      prefetch: true,
      children: "Two Sum",
    });
    assert.equal(element.props.prefetch, true);
  });
});

describe("high fanout list prefetch policy", () => {
  it("disables prefetching in system design, blog, and compare list links", () => {
    const expectations = [
      ["app/system-design/[slug]/page.tsx", 2],
      ["app/blog/[slug]/page.tsx", 2],
      ["app/compare/[pair]/page.tsx", 6],
    ] as const;

    for (const [file, expectedCount] of expectations) {
      const source = fs.readFileSync(file, "utf8");
      assert.equal(source.match(/prefetch=\{false\}/g)?.length ?? 0, expectedCount, file);
    }
  });
});
