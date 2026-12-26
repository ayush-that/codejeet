// Each test file runs in its own process, so chdir before dynamically importing
// lib/blog-data reproduces the Cloudflare Workers runtime where public/ is only
// reachable through the ASSETS binding.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { BLOG_SHARD_COUNT, blogShardId } from "../lib/blog/shards";

const originalCwd = process.cwd();
const emptyCwd = fs.mkdtempSync(path.join(os.tmpdir(), "codejeet-blog-no-fs-"));

let getBlogPost: (typeof import("../lib/blog-data"))["getBlogPost"];

before(async () => {
  process.chdir(emptyCwd);
  ({ getBlogPost } = await import("../lib/blog-data"));
});

after(() => {
  delete (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")];
  process.chdir(originalCwd);
  fs.rmSync(emptyCwd, { recursive: true, force: true });
});

function useAssets(handler: (url: URL) => Response | Promise<Response>) {
  (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")] = {
    env: {
      ASSETS: {
        fetch: handler,
      },
    },
  };
}

describe("blog shards and on-demand rendering", () => {
  it("hashes slugs deterministically into [0, BLOG_SHARD_COUNT)", () => {
    const idA = blogShardId("google-interview-questions");
    const idB = blogShardId("google-interview-questions");
    assert.equal(idA, idB);
    assert.ok(Number.isInteger(idA) && idA >= 0 && idA < BLOG_SHARD_COUNT);
  });

  it("reads a blog post from its shard on the ASSETS binding", async () => {
    const requested: string[] = [];
    const slug = "google-interview-questions";
    useAssets((url) => {
      requested.push(url.pathname);
      return new Response(
        JSON.stringify({
          [slug]: {
            slug,
            title: "Google Interview Questions",
            description: "Guide",
            date: "2026-01-01",
            category: "company-guides",
            content: "# Hello",
          },
        }),
        { headers: { "content-type": "application/json" } }
      );
    });

    const post = await getBlogPost(slug);

    assert.equal(post?.title, "Google Interview Questions");
    assert.deepEqual(requested, [`/data/blog-shards/${blogShardId(slug)}.json`]);
  });

  it("returns null for prototype keys and unsafe slugs without hitting ASSETS", async () => {
    const requested: string[] = [];
    useAssets((url) => {
      requested.push(url.pathname);
      return new Response("{}", { headers: { "content-type": "application/json" } });
    });

    assert.equal(await getBlogPost("../blog-index"), null);
    assert.equal(await getBlogPost("a/b"), null);
    assert.equal(await getBlogPost(""), null);
    assert.deepEqual(requested, []);

    assert.equal(await getBlogPost("constructor"), null);
    assert.deepEqual(requested, [`/data/blog-shards/${blogShardId("constructor")}.json`]);
  });

  it("surfaces ASSETS failures instead of treating them as 404s", async () => {
    useAssets(() => new Response("boom", { status: 500 }));
    await assert.rejects(() => getBlogPost("some-post"), /ASSETS read/);
  });

  it("configures app/blog/[slug]/page.tsx for on-demand ISR rendering", () => {
    const source = fs.readFileSync(
      path.join(originalCwd, "app", "blog", "[slug]", "page.tsx"),
      "utf8"
    );
    assert.doesNotMatch(source, /export const dynamic\s*=\s*["']force-static["']/);
    assert.match(source, /export const dynamicParams\s*=\s*true/);
    assert.match(source, /export function generateStaticParams\(\)\s*\{\s*return \[\];\s*\}/);
  });
});
