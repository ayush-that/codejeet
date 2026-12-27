import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clampBlogDate } from "../lib/blog/dates";

describe("clampBlogDate", () => {
  it("clamps future dates to today", () => {
    assert.equal(clampBlogDate("2032-10-04", "2026-07-07"), "2026-07-07");
    assert.equal(clampBlogDate("2025-01-01", "2026-07-07"), "2025-01-01");
  });

  it("uses today when date is empty", () => {
    assert.equal(clampBlogDate("", "2026-07-07"), "2026-07-07");
  });
});
