import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COMPANY_QUESTIONS_PER_PAGE,
  companyPageCount,
  companyPagePath,
  companyQuestionsForPage,
  parseCompanyPage,
} from "../lib/company-pagination";
import { companyMetadata } from "../lib/seo";
import { SITE_URL } from "../lib/site";

describe("companyPageCount", () => {
  it("uses one page through the exact 100-question boundary", () => {
    assert.equal(companyPageCount(0), 1);
    assert.equal(companyPageCount(1), 1);
    assert.equal(companyPageCount(100), 1);
    assert.equal(companyPageCount(101), 2);
    assert.equal(companyPageCount(2289), 23);
  });
});

describe("parseCompanyPage", () => {
  it("accepts only canonical in-range page numbers after the first page", () => {
    assert.equal(parseCompanyPage("2", 23), 2);
    assert.equal(parseCompanyPage("23", 23), 23);
    assert.equal(parseCompanyPage("1", 23), null);
    assert.equal(parseCompanyPage("24", 23), null);
    assert.equal(parseCompanyPage("2", 1), null);
    assert.equal(parseCompanyPage("0", 23), null);
    assert.equal(parseCompanyPage("02", 23), null);
    assert.equal(parseCompanyPage("abc", 23), null);
  });
});

describe("companyQuestionsForPage", () => {
  it("slices the requested page without dropping the final partial page", () => {
    const questions = Array.from({ length: 101 }, (_, index) => index + 1);

    assert.equal(COMPANY_QUESTIONS_PER_PAGE, 100);
    assert.deepEqual(companyQuestionsForPage(questions, 1).length, 100);
    assert.deepEqual(companyQuestionsForPage(questions, 2), [101]);
    assert.deepEqual(companyQuestionsForPage(questions, 3), []);
  });
});

describe("companyPagePath", () => {
  it("keeps page one at the canonical company URL", () => {
    assert.equal(companyPagePath("google", 1), "/company/google");
    assert.equal(companyPagePath("google", 2), "/company/google/page/2");
  });
});

describe("companyMetadata", () => {
  const profile = {
    slug: "acme",
    displayName: "Acme",
    questionCount: 101,
    difficultyDist: { easy: 40, medium: 40, hard: 21 },
    topTopics: [],
    questions: [],
  };

  it("keeps the first page canonical and self-canonicalizes later pages", () => {
    const first = companyMetadata(profile);
    const second = companyMetadata(profile, 2);

    assert.equal(first.title, "Acme Interview Questions (101 LeetCode Problems)");
    assert.equal(first.alternates?.canonical, `${SITE_URL}/company/acme`);
    // Past 60 characters the "| CodeJeet" suffix is dropped.
    assert.deepEqual(second.title, {
      absolute: "Acme Interview Questions - Page 2 (101 LeetCode Problems)",
    });
    assert.equal(second.alternates?.canonical, `${SITE_URL}/company/acme/page/2`);
  });
});
