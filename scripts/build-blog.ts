import fs from "fs/promises";
import path from "path";
import matter from "gray-matter";
import { BLOG_PUBLISHED_DATE, clampBlogDate } from "../lib/blog/dates";
import { BLOG_SHARD_COUNT, blogShardId } from "../lib/blog/shards";
import { relatedByCategory, type BlogIndexEntry, type BlogPost } from "../lib/blog-data";

const BLOG_DIR = path.join(process.cwd(), "content", "blog");
const LEGACY_OUT_DIR = path.join(process.cwd(), "public", "data", "blog");
const SHARD_DIR = path.join(process.cwd(), "public", "data", "blog-shards");
const READ_CONCURRENCY = 32;

async function main() {
  let files: string[];
  try {
    files = (await fs.readdir(BLOG_DIR)).filter((f) => f.endsWith(".md")).sort();
  } catch {
    console.warn("No content/blog directory found, skipping blog JSON generation");
    return;
  }

  const indexPath = path.join(process.cwd(), "public", "data", "blog-index.json");
  const dateBySlug = new Map<string, string>();
  let related = new Map<string, BlogPost["related"]>();
  try {
    const index = JSON.parse(await fs.readFile(indexPath, "utf8")) as BlogIndexEntry[];
    related = relatedByCategory(index);
    for (const entry of index) {
      dateBySlug.set(entry.slug, entry.date);
    }
  } catch {
    // blog-index.json is optional when build-data has not run yet
  }

  const today = new Date().toISOString().split("T")[0];
  const shards: Record<string, BlogPost>[] = Array.from({ length: BLOG_SHARD_COUNT }, () => ({}));

  let cursor = 0;
  let written = 0;
  const workerCount = Math.min(READ_CONCURRENCY, files.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (cursor < files.length) {
        const file = files[cursor++];
        const slug = file.replace(/\.md$/, "");
        const raw = await fs.readFile(path.join(BLOG_DIR, file), "utf8");
        const { data, content: body } = matter(raw);
        // The page renders the frontmatter title as its h1.
        const content = body.replace(/^\s*# [^\n]*\n/, "");

        const rawDate = dateBySlug.get(slug) ?? BLOG_PUBLISHED_DATE;
        const date = clampBlogDate(rawDate, today);

        const post: BlogPost = {
          slug,
          title: (data.title as string) ?? "",
          description: (data.description as string) ?? "",
          date,
          category: (data.category as string) ?? "",
          content,
          related: related.get(slug),
        };
        if (data.company) post.company = data.company as string;
        if (Array.isArray(data.tags)) post.tags = data.tags as string[];

        shards[blogShardId(slug)][slug] = post;
        written++;
      }
    })
  );

  await fs.rm(LEGACY_OUT_DIR, { recursive: true, force: true });
  await fs.rm(SHARD_DIR, { recursive: true, force: true });
  await fs.mkdir(SHARD_DIR, { recursive: true });
  await Promise.all(
    shards.map((shard, i) => {
      const ordered: Record<string, BlogPost> = {};
      for (const key of Object.keys(shard).sort()) {
        ordered[key] = shard[key];
      }
      return fs.writeFile(path.join(SHARD_DIR, `${i}.json`), JSON.stringify(ordered));
    })
  );

  console.log(
    `Wrote ${written} blog post(s) across ${BLOG_SHARD_COUNT} shard(s) in ${path.relative(process.cwd(), SHARD_DIR)}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
