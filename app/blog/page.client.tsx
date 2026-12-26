"use client";

import { useDeferredValue, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ContentSponsor } from "@/components/AdPlacements";
import {
  subscribeToBlog,
  getBlogSnapshot,
  getBlogServerSnapshot,
  blogStatusCopy,
  retryBlog,
  BLOG_PAGE_SIZE,
  filterBlogPosts,
  needsFullBlogIndex,
  preloadBlogIndex,
  type BlogPost,
  type BlogStore,
} from "@/lib/blog-store";

// Two of every page's 24 cards are sponsor slots, placed after these posts.
const AD_AFTER = new Set([1, 11]);

const CATEGORIES = [
  { label: "All", value: "all" },
  { label: "Company Guides", value: "company-guide" },
  { label: "DSA Patterns", value: "dsa-patterns" },
  { label: "Tips & Strategies", value: "tips" },
] as const;

const idleSnapshot: BlogStore = { posts: [], loading: false, error: null };

function subscribeIdle() {
  return () => {};
}

function getIdleSnapshot() {
  return idleSnapshot;
}

export function BlogClient({
  initialPosts,
  totalCount,
}: {
  initialPosts: BlogPost[];
  totalCount: number;
}) {
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const deferredSearch = useDeferredValue(search);
  const needsFullIndex = needsFullBlogIndex(category, search, deferredSearch, page);
  const snapshot = useSyncExternalStore(
    needsFullIndex ? subscribeToBlog : subscribeIdle,
    needsFullIndex ? getBlogSnapshot : getIdleSnapshot,
    needsFullIndex ? getBlogServerSnapshot : getIdleSnapshot
  );
  const posts = needsFullIndex ? snapshot.posts : initialPosts;
  const loading = needsFullIndex ? snapshot.loading : false;
  const error = needsFullIndex ? snapshot.error : null;

  function updateCategory(v: string) {
    setCategory(v);
    setPage(1);
  }
  function updateSearch(v: string) {
    setSearch(v);
    setPage(1);
  }

  const filtered = useMemo(
    () => filterBlogPosts(posts, category, deferredSearch),
    [posts, category, deferredSearch]
  );

  const matchCount = needsFullIndex ? filtered.length : totalCount;
  const totalPages = Math.max(1, Math.ceil(matchCount / BLOG_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (currentPage - 1) * BLOG_PAGE_SIZE,
    currentPage * BLOG_PAGE_SIZE
  );
  const status = blogStatusCopy(
    needsFullIndex ? snapshot : idleSnapshot,
    needsFullIndex ? filtered.length : matchCount
  );

  return (
    <div>
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <Button
              key={cat.value}
              variant={category === cat.value ? "default" : "outline"}
              size="sm"
              onMouseEnter={cat.value !== "all" ? preloadBlogIndex : undefined}
              onFocus={cat.value !== "all" ? preloadBlogIndex : undefined}
              onClick={() => updateCategory(cat.value)}
            >
              {cat.label}
            </Button>
          ))}
        </div>
        <Input
          placeholder="Search posts..."
          value={search}
          onMouseEnter={preloadBlogIndex}
          onFocus={preloadBlogIndex}
          onChange={(e) => updateSearch(e.target.value)}
          className="sm:ml-auto sm:max-w-xs"
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="rounded-lg border bg-card p-5 animate-pulse">
              <div className="h-5 bg-muted rounded w-3/4 mb-3" />
              <div className="h-4 bg-muted rounded w-full mb-2" />
              <div className="h-4 bg-muted rounded w-2/3 mb-3" />
              <div className="h-3 bg-muted rounded w-1/4" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="py-12 text-center">
          <p className="text-muted-foreground">{status}</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => retryBlog()}>
            Retry
          </Button>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground mb-4">
            {matchCount} {matchCount === 1 ? "post" : "posts"}
            {category !== "all" || search ? " found" : ""}
          </p>

          {paginated.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {paginated.map((post, index) => [
                <Link
                  key={post.slug}
                  href={`/blog/${post.slug}`}
                  prefetch={false}
                  className="group block rounded-lg border bg-card p-5 hover:bg-accent transition-colors"
                >
                  <h3 className="font-semibold text-card-foreground group-hover:text-accent-foreground">
                    {post.title}
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground line-clamp-2">
                    {post.description}
                  </p>
                  <time className="mt-3 block text-xs text-muted-foreground">{post.date}</time>
                </Link>,
                AD_AFTER.has(index) && <ContentSponsor key={`ad-${index}`} />,
              ])}
            </div>
          ) : (
            <p className="text-muted-foreground py-12 text-center">{status}</p>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 mt-8">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages}
                onMouseEnter={preloadBlogIndex}
                onFocus={preloadBlogIndex}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
