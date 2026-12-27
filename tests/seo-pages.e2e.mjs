import assert from "node:assert/strict";
import fs from "node:fs/promises";

const [baseUrl, reportPath] = process.argv.slice(2);
if (!baseUrl || !reportPath) {
  throw new Error("Usage: node tests/seo-pages.e2e.mjs BASE_URL REPORT_PATH");
}

const results = [];
async function check(path, verify) {
  try {
    const response = await fetch(new URL(path, baseUrl));
    const html = await response.text();
    assert.equal(response.status, 200);
    verify(html);
    results.push({ path, passed: true });
  } catch (error) {
    results.push({ path, passed: false, error: error.message.split("\n")[0] });
  }
}

await check("/company/de-shaw/minimum-runes-to-add-to-cast-spell", (html) => {
  assert.match(html, /<title>Minimum Runes to Add to Cast Spell/);
  assert.match(html, /<meta name="robots" content="noindex, follow"/);
  assert.match(
    html,
    /rel="canonical" href="https:\/\/codejeet.com\/company\/de-shaw\/minimum-runes-to-add-to-cast-spell"/
  );
  assert.doesNotMatch(html, /href="\/problem\/minimum-runes-to-add-to-cast-spell"/);
  assert.match(
    html,
    /href="https:\/\/leetcode.com\/problems\/minimum-runes-to-add-to-cast-spell\/"/
  );
});

await check("/company/oracle/basic-calculator-ii", (html) => {
  assert.match(html, /rel="canonical" href="https:\/\/codejeet.com\/problem\/basic-calculator-ii"/);
  assert.match(html, /<meta name="robots" content="noindex, follow"/);
  assert.match(html, /href="\/problem\/basic-calculator-ii"/);
});

for (const [path, missingSlug] of [
  ["/company/6sense", "count-univalue-subtrees"],
  ["/topic/two-pointers", "meeting-rooms-ii"],
  ["/difficulty/medium", "meeting-rooms-ii"],
  ["/compare/coupang-vs-salesforce", "split-bst"],
  [
    "/problem/subarrays-with-k-different-integers",
    "longest-substring-with-at-most-two-distinct-characters",
  ],
]) {
  await check(path, (html) => {
    assert.doesNotMatch(html, new RegExp(`href="/problem/${missingSlug}"`));
    assert.ok(html.includes(`href="https://leetcode.com/problems/${missingSlug}/"`));
  });
}

await check("/sitemap.xml", (xml) => {
  // Only comparison posts with no /compare page to point at are listed.
  assert.doesNotMatch(xml, /\/blog\/amazon-vs-google-interview-comparison<\/loc>/);
  assert.match(xml, /\/blog\/airbnb-vs-morgan-stanley-interview-comparison<\/loc>/);
  assert.doesNotMatch(xml, /<loc>https:\/\/codejeet.com\/system-design<\/loc>/);
  assert.match(xml, /<loc>https:\/\/codejeet.com\/system-design\/[^<]+<\/loc>/);
  assert.match(xml, /<loc>https:\/\/codejeet.com\/problem\/two-sum<\/loc>/);
});

const meta = (html, key) =>
  html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`))?.[1];
const canonical = (html) => html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
const title = (html) => html.match(/<title>([^<]*)<\/title>/)?.[1];
const h1Count = (html) => html.match(/<h1[ >]/g)?.length ?? 0;
const jsonLd = (html) =>
  [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(
    ([, body]) => JSON.parse(body)
  );
const ofType = (html, type) => jsonLd(html).filter((data) => data["@type"] === type);

for (const path of [
  "/",
  "/dashboard",
  "/blog",
  "/blog/amazon-easy-interview-questions-guide",
  "/companies",
  "/company/apple/page/2",
  "/company/apple/easy",
  "/compare",
  "/compare/apple-vs-flipkart",
  "/topic/two-pointers",
  "/difficulty/easy",
  "/system-design/design-a-rate-limiter",
  "/about",
  "/leetcode-company-tags",
]) {
  await check(path, (html) => {
    assert.ok(meta(html, "og:image"), "og:image");
    assert.equal(meta(html, "og:site_name"), "CodeJeet");
    assert.equal(meta(html, "twitter:image"), meta(html, "og:image"));
    assert.equal(h1Count(html), 1, "h1 count");
    assert.doesNotMatch(title(html), /CodeJeet.*\| CodeJeet/);
  });
}

for (const path of ["/company/apple", "/problem/two-sum"]) {
  await check(path, (html) => {
    assert.match(meta(html, "og:image"), /opengraph-image/);
    assert.equal(meta(html, "twitter:image"), meta(html, "og:image"));
  });
}

for (const path of ["/company/apple", "/compare/apple-vs-flipkart"]) {
  await check(path, (html) => {
    const trails = ofType(html, "BreadcrumbList");
    assert.equal(trails.length, 1, "BreadcrumbList count");
    assert.ok(!JSON.stringify(trails).includes("codejeet.com/dashboard"), "crumb target");
  });
}

for (const path of ["/", "/company/apple", "/leetcode-company-tags"]) {
  await check(path, (html) => {
    const visible = html.replace(/<script[\s\S]*?<\/script>/g, "").replaceAll("&#x27;", "'");
    const [faq] = ofType(html, "FAQPage");
    for (const { name, acceptedAnswer } of faq.mainEntity) {
      assert.ok(visible.includes(name), `hidden FAQ question: ${name}`);
      assert.ok(visible.includes(acceptedAnswer.text), `hidden FAQ answer: ${name}`);
    }
  });
}

for (const [slug, expected] of [
  ["airbnb-vs-morgan-stanley", "/blog/airbnb-vs-morgan-stanley-interview-comparison"],
  ["accenture-vs-snapchat", "/compare/accenture-vs-snap"],
]) {
  await check(`/blog/${slug}-interview-comparison`, (html) => {
    assert.equal(canonical(html), `https://codejeet.com${expected}`);
  });
}

await check("/blog/quickselect-interview-questions-patterns", (html) => {
  assert.equal(h1Count(html), 1, "h1 count");
});

await check("/blog/accenture-binary-search-interview-questions", (html) => {
  assert.ok(title(html).length <= 60 || !title(html).endsWith("| CodeJeet"), title(html));
});

for (const slug of ["abbreviating-the-product-of-a-range", "add-two-promises"]) {
  await check(`/problem/${slug}`, (html) => {
    assert.doesNotMatch(meta(html, "description"), /Asked by (0|1) companies|Topics: \./);
  });
}

await check("/problem/subarrays-with-k-different-integers", (html) => {
  assert.ok(meta(html, "description").length <= 160, meta(html, "description"));
  assert.ok(title(html).length <= 60 || !title(html).endsWith("| CodeJeet"), title(html));
});

// Posts in one category link to different neighbours, not all to the same first few.
const relatedSeen = new Set();
for (const slug of [
  "quickselect-interview-questions-patterns",
  "trie-interview-questions-patterns",
]) {
  await check(`/blog/${slug}`, (html) => {
    const section = html.slice(html.indexOf("Related Articles"));
    const links = [...section.matchAll(/href="\/blog\/([^"]+)"/g)].map(([, link]) => link);
    assert.equal(links.length, 3, "related link count");
    assert.ok(!links.includes(slug), "self link");
    assert.ok(
      links.every((link) => !relatedSeen.has(link)),
      `repeated: ${links}`
    );
    links.forEach((link) => relatedSeen.add(link));
  });
}

await check("/robots.txt", (text) => {
  for (const group of text.split(/\n\n/).filter((block) => block.includes("User-Agent"))) {
    assert.match(group, /Disallow: \/(api\/)?$/m, group.split("\n")[0]);
  }
});

await check("/sitemap.xml", (xml) => {
  assert.doesNotMatch(xml, /<lastmod>2026-07-07/);
});

await fs.writeFile(
  reportPath,
  JSON.stringify({ baseUrl, checkedAt: new Date().toISOString(), results }, null, 2) + "\n"
);
console.log(JSON.stringify(results, null, 2));
process.exitCode = results.some((result) => !result.passed) ? 1 : 0;
