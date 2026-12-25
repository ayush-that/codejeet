import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COMPANY_FILTER_QUESTIONS_PER_PAGE,
  companyFilterDocumentTitle,
  companyFilterPageCount,
  companyFilterPagePath,
  companyFilterQuestionsForPage,
  parseCompanyFilterPage,
} from "../lib/company-filter-pagination";

describe("companyFilterPageCount", () => {
  it("uses one page through the exact page-size boundary", () => {
    assert.equal(COMPANY_FILTER_QUESTIONS_PER_PAGE, 100);
    assert.equal(companyFilterPageCount(0), 1);
    assert.equal(companyFilterPageCount(1), 1);
    assert.equal(companyFilterPageCount(100), 1);
    assert.equal(companyFilterPageCount(101), 2);
    assert.equal(companyFilterPageCount(1286), 13);
  });
});

describe("parseCompanyFilterPage", () => {
  it("accepts only canonical in-range page numbers after the first page", () => {
    assert.equal(parseCompanyFilterPage("2", 13), 2);
    assert.equal(parseCompanyFilterPage("13", 13), 13);
    assert.equal(parseCompanyFilterPage("1", 13), null);
    assert.equal(parseCompanyFilterPage("14", 13), null);
    assert.equal(parseCompanyFilterPage("2", 1), null);
    assert.equal(parseCompanyFilterPage("0", 13), null);
    assert.equal(parseCompanyFilterPage("02", 13), null);
    assert.equal(parseCompanyFilterPage("abc", 13), null);
    assert.equal(parseCompanyFilterPage("1.5", 13), null);
    assert.equal(parseCompanyFilterPage("9007199254740993", 9007199254740993), null);
  });
});

describe("companyFilterQuestionsForPage", () => {
  it("slices the requested page without dropping the final partial page", () => {
    const questions = Array.from({ length: 101 }, (_, index) => index + 1);

    assert.equal(companyFilterQuestionsForPage(questions, 1).length, 100);
    assert.deepEqual(companyFilterQuestionsForPage(questions, 2), [101]);
    assert.deepEqual(companyFilterQuestionsForPage(questions, 3), []);
  });
});

describe("companyFilterPagePath", () => {
  it("keeps page one on the filter URL and nests later pages under /page", () => {
    assert.equal(companyFilterPagePath("google", "array", 1), "/company/google/array");
    assert.equal(companyFilterPagePath("google", "array", 2), "/company/google/array/page/2");
    assert.equal(companyFilterPagePath("google", "hard", 13), "/company/google/hard/page/13");
  });
});

describe("companyFilterDocumentTitle", () => {
  it("leaves the first page title alone and inserts the page number later", () => {
    const title = "Google Array Interview Questions (1286 Problems)";
    const openGraph = "Google Array Interview Questions | CodeJeet";

    assert.equal(companyFilterDocumentTitle(title, 1), title);
    assert.equal(
      companyFilterDocumentTitle(title, 2),
      "Google Array Interview Questions - Page 2 (1286 Problems)"
    );
    assert.equal(companyFilterDocumentTitle(openGraph, 1), openGraph);
    assert.equal(
      companyFilterDocumentTitle(openGraph, 2),
      "Google Array Interview Questions - Page 2 | CodeJeet"
    );
  });
});
