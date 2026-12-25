import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";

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

let OpenGraphImage: (typeof import("../app/opengraph-image"))["default"];
let CompanyOGImage: (typeof import("../app/company/[slug]/opengraph-image"))["default"];
let ProblemOGImage: (typeof import("../app/problem/[slug]/opengraph-image"))["default"];

const originalCwd = process.cwd();
let emptyCwd: string;

// lib/pseo-data.ts fixes its data directory to the cwd at import time, so import from
// an empty one to keep local public/data files from shadowing the mocked ASSETS.
before(async () => {
  emptyCwd = fs.mkdtempSync(path.join(os.tmpdir(), "codejeet-og-"));
  process.chdir(emptyCwd);
  OpenGraphImage = (await import("../app/opengraph-image")).default;
  CompanyOGImage = (await import("../app/company/[slug]/opengraph-image")).default;
  ProblemOGImage = (await import("../app/problem/[slug]/opengraph-image")).default;
});

after(() => {
  delete (globalThis as Record<symbol, unknown>)[contextKey];
  process.chdir(originalCwd);
  fs.rmSync(emptyCwd, { recursive: true, force: true });
});

describe("OpenGraph images", () => {
  it("renders valid root, problem, and company images with cache headers", async () => {
    setAssets((url) => {
      if (url.pathname.endsWith("/problems/og-test-problem.json")) {
        return Response.json(problem);
      }
      if (url.pathname.endsWith("/problem-companies.json")) {
        return Response.json({ [problem.slug]: [profile.slug] });
      }
      if (url.pathname === `/data/companies/${profile.slug}.json`) {
        return Response.json(profile);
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
      return new Response(null, { status: 404 });
    });

    const problemResponse = await ProblemOGImage({
      params: Promise.resolve({ slug: "og-unknown-problem" }),
    });
    const companyResponse = await CompanyOGImage({
      params: Promise.resolve({ slug: "og-unknown-company" }),
    });
    const reservedResponse = await CompanyOGImage({
      params: Promise.resolve({ slug: "constructor" }),
    });

    for (const response of [problemResponse, companyResponse, reservedResponse]) {
      assert.equal(response.status, 404);
      assert.equal(response.headers.get("Cache-Control"), "no-store");
      assert.equal(await response.text(), "Not Found");
    }
    assert.equal(requested.includes("/data/problem-companies.json"), false);
  });
});
