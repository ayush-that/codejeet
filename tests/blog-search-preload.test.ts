import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import {
  createBlogStore,
  filterBlogPosts,
  needsFullBlogIndex,
  type BlogPost,
} from "../lib/blog-store";

const posts: BlogPost[] = [
  {
    slug: "arrays",
    title: "Arrays and Hashing",
    description: "A guide",
    date: "2026-01-01",
    category: "dsa-patterns",
  },
  {
    slug: "google",
    title: "Google Interview Guide",
    description: "A company guide",
    date: "2026-01-02",
    category: "company-guide",
  },
  {
    slug: "systems",
    title: "SYSTEM Design Basics",
    description: "A tips guide",
    date: "2026-01-03",
    category: "tips",
  },
];

function flush(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function naiveFilter(posts: readonly BlogPost[], category: string, search: string): BlogPost[] {
  let result = posts;
  if (category !== "all") result = result.filter((post) => post.category === category);
  if (search.trim()) {
    const query = search.toLowerCase();
    result = result.filter((post) => post.title.toLowerCase().includes(query));
  }
  return [...result];
}

describe("blog index preloading and search filtering", () => {
  it("preloads once and shares the in-flight request with subscribe", async () => {
    let calls = 0;
    let resolveLoad!: (value: BlogPost[]) => void;
    const blog = createBlogStore(() => {
      calls += 1;
      return new Promise((resolve) => {
        resolveLoad = resolve;
      });
    });

    blog.preload();
    blog.preload();
    blog.subscribe(() => {});
    assert.equal(calls, 1);
    assert.equal(blog.getSnapshot().loading, true);

    resolveLoad([posts[0]]);
    await flush();
    assert.equal(calls, 1);
    assert.deepEqual(blog.getSnapshot().posts, [posts[0]]);
  });

  it("matches naive filtering for categories, case, whitespace, and empty results", () => {
    const cases = [
      ["all", "system"],
      ["dsa-patterns", "ARRAYS"],
      ["company-guide", "interview"],
      ["tips", "missing"],
      ["all", "   "],
      ["company-guide", "zzzz-no-match"],
    ] as const;

    for (const [category, search] of cases) {
      assert.deepEqual(
        filterBlogPosts(posts, category, search),
        naiveFilter(posts, category, search),
        `${category}/${search}`
      );
    }
  });

  it("keeps the full index selected while a cleared search settles", () => {
    assert.equal(needsFullBlogIndex("all", "", "", 1), false);
    assert.equal(needsFullBlogIndex("all", "", "missing-from-page-1", 1), true);
    assert.equal(needsFullBlogIndex("all", "", "", 1), false);
    assert.equal(needsFullBlogIndex("all", "react", "", 1), true);
    assert.equal(needsFullBlogIndex("dsa-patterns", "", "", 1), true);
    assert.equal(needsFullBlogIndex("all", "", "", 2), true);
  });

  it("wires intent preloading and deferred search in the blog client", () => {
    const source = fs.readFileSync("app/blog/page.client.tsx", "utf8");
    assert.ok(source.includes("useDeferredValue(search)"));
    assert.ok(source.includes("needsFullBlogIndex(category, search, deferredSearch, page)"));
    assert.ok(source.includes("filterBlogPosts(posts, category, deferredSearch)"));
    assert.ok(source.includes('onMouseEnter={cat.value !== "all" ? preloadBlogIndex : undefined}'));
    assert.ok(source.includes('onFocus={cat.value !== "all" ? preloadBlogIndex : undefined}'));
    assert.ok(source.includes("onMouseEnter={preloadBlogIndex}"));
    assert.ok(source.includes("onFocus={preloadBlogIndex}"));
  });
});
