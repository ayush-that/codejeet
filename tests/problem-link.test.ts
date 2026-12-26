import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, mock } from "node:test";
import { ProblemLink } from "../components/seo/ProblemLink";

const availableSlugs = new Set(["two-sum"]);

describe("ProblemLink synchronous rendering", () => {
  it("renders an internal problem link synchronously", () => {
    const element = ProblemLink({ slug: "two-sum", availableSlugs, children: "Two Sum" });

    assert.equal(element.props.href, "/problem/two-sum");
    assert.equal(element.props.prefetch, false);
    assert.equal(
      renderToStaticMarkup(
        createElement(ProblemLink, { slug: "two-sum", availableSlugs }, "Two Sum")
      ),
      '<a href="/problem/two-sum">Two Sum</a>'
    );
  });

  it("renders an external LeetCode link as a plain anchor synchronously", () => {
    const element = ProblemLink({ slug: "missing-problem", availableSlugs, children: "Missing" });

    assert.equal(element.type, "a");
    assert.equal(element.props.href, "https://leetcode.com/problems/missing-problem/");
    assert.equal(
      renderToStaticMarkup(
        createElement(ProblemLink, { slug: "missing-problem", availableSlugs }, "Missing")
      ),
      '<a href="https://leetcode.com/problems/missing-problem/">Missing</a>'
    );
  });

  it("strips Next Link props from external links and preserves anchor attributes", () => {
    const element = ProblemLink({
      slug: "missing-problem",
      availableSlugs,
      prefetch: true,
      replace: true,
      scroll: false,
      onNavigate: () => {},
      target: "_blank",
      rel: "noopener noreferrer",
      children: "Missing",
    });

    assert.equal(element.type, "a");
    assert.equal("prefetch" in element.props, false);
    assert.equal("replace" in element.props, false);
    assert.equal("scroll" in element.props, false);
    assert.equal("onNavigate" in element.props, false);
    assert.equal(element.props.target, "_blank");
    assert.equal(element.props.rel, "noopener noreferrer");

    const html = renderToStaticMarkup(element);
    assert.ok(html.includes('target="_blank"'));
    assert.ok(html.includes('rel="noopener noreferrer"'));
    assert.ok(!html.includes("prefetch"));
    assert.ok(!html.includes("onNavigate"));
  });

  it("keeps the async fallback when availableSlugs is omitted", async () => {
    mock.method(fs, "readFile", async () => JSON.stringify(["two-sum"]));

    try {
      const element = ProblemLink({ slug: "two-sum", children: "Two Sum" });
      assert.equal(typeof element.type, "function");
      assert.notEqual(element.type, "a");

      const renderAsyncFallback = element.type as (
        props: unknown
      ) => Promise<ReactElement<{ href: string; prefetch?: boolean }>>;
      const rendered = await renderAsyncFallback(element.props);
      assert.equal(rendered.props.href, "/problem/two-sum");
      assert.equal(rendered.props.prefetch, false);
    } finally {
      mock.restoreAll();
    }
  });
});
