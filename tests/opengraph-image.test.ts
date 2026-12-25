import assert from "node:assert/strict";
import { describe, it } from "node:test";
import OpenGraphImage from "../app/opengraph-image";
import CompanyOGImage from "../app/company/[slug]/opengraph-image";
import ProblemOGImage from "../app/problem/[slug]/opengraph-image";

const cacheControl = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400";
const contextKey = Symbol.for("__cloudflare-context__");

const problem = {
  id: "1",
  title: "Two Sum",
  slug: "og-test-problem",
  difficulty: "Easy",
  category: "Algorithms",
  content_html: "",
  content_markdown: "",
  question: "",
  examples: "",
  constraints: "",
  topics: ["Array", "Hash Table"],
  total_accepted: 1,
  total_submissions: 1,
  acceptance_rate: "50%",
  similar_questions: [],
  hints: [],
};

const profile = {
  slug: "og-test-company",
  displayName: "Test Company",
  questionCount: 1,
  difficultyDist: { easy: 1, medium: 0, hard: 0 },
  topTopics: [],
  questions: [],
};

function setAssets(fetch: (url: URL) => Response | Promise<Response>) {
  (globalThis as Record<symbol, unknown>)[contextKey] = { env: { ASSETS: { fetch } } };
}

describe("OpenGraph images", () => {
  it("renders valid root, problem, and company images with cache headers", async () => {
    setAssets((url) => {
      if (url.pathname.endsWith("/problems/og-test-problem.json")) {
        return Response.json(problem);
      }
      if (url.pathname.endsWith("/problem-companies.json")) {
        return Response.json({ [problem.slug]: [profile.slug] });
      }
      if (url.pathname.endsWith("/company-profiles.json")) {
        return Response.json({ [profile.slug]: profile });
      }
      return new Response(null, { status: 404 });
    });

    const root = OpenGraphImage();
    const problemImage = await ProblemOGImage({ params: Promise.resolve({ slug: problem.slug }) });
    const companyImage = await CompanyOGImage({ params: Promise.resolve({ slug: profile.slug }) });

    for (const response of [root, problemImage, companyImage]) {
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("Cache-Control"), cacheControl);
    }
  });

  it("returns uncached 404 responses for unknown slugs without rendering images", async () => {
    const requested: string[] = [];
    setAssets((url) => {
      requested.push(url.pathname);
      if (url.pathname.endsWith("/problem-companies.json")) {
        return Response.json({});
      }
      if (url.pathname.endsWith("/company-profiles.json")) {
        return Response.json({ [profile.slug]: profile });
      }
      return new Response(null, { status: 404 });
    });

    const problemResponse = await ProblemOGImage({
      params: Promise.resolve({ slug: "og-unknown-problem" }),
    });
    const companyResponse = await CompanyOGImage({
      params: Promise.resolve({ slug: "og-unknown-company" }),
    });

    for (const response of [problemResponse, companyResponse]) {
      assert.equal(response.status, 404);
      assert.equal(response.headers.get("Cache-Control"), "no-store");
      assert.equal(await response.text(), "Not Found");
    }
    assert.equal(requested.includes("/data/problem-companies.json"), false);
  });
});
