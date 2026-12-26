import assert from "node:assert/strict";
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
