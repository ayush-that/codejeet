import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { after, before, describe, it, mock } from "node:test";
import { ProblemLink } from "../components/seo/ProblemLink";

describe("ProblemLink prefetch policy", () => {
  before(() => {
    mock.method(fs, "readFile", async () => JSON.stringify(["two-sum"]));
  });

  after(() => {
    mock.restoreAll();
  });

  it("disables viewport prefetching by default for internal problem routes", async () => {
    const element = await ProblemLink({ slug: "two-sum", children: "Two Sum" });
    assert.equal(element.props.href, "/problem/two-sum");
    assert.equal(element.props.prefetch, false);
  });

  it("allows callers to opt into prefetching explicitly", async () => {
    const element = await ProblemLink({ slug: "two-sum", prefetch: true, children: "Two Sum" });
    assert.equal(element.props.prefetch, true);
  });
});
