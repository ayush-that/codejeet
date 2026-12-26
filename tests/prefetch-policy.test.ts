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
  it("disables prefetching on every Link in system design, blog, and compare pages", () => {
    const files = [
      "app/system-design/[slug]/page.tsx",
      "app/blog/[slug]/page.tsx",
      "app/compare/[pair]/page.tsx",
    ];
    const linkTag = /<Link\b(?:"[^"]*"|'[^']*'|\{[^{}]*\}|[^<>])*?>/g;

    for (const file of files) {
      const source = fs.readFileSync(file, "utf8");
      const links = source.match(linkTag) ?? [];
      assert.ok(links.length >= 1, `${file} should contain Link elements`);
      for (const link of links) {
        assert.ok(link.includes("prefetch={false}"), `${file}: ${link}`);
      }
    }
  });
});
