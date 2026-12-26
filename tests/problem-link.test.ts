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
