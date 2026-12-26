import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { loadAllQuestions } from "../lib/data";
import { capitalizeWords } from "../utils/utils";

const CSV_HEADER = "ID,Title,URL,Is Premium,Acceptance %,Difficulty,Frequency %,Topics,Timeframe\n";

function csvRow(id: number, title: string, slug: string): string {
  return `${id},${title},https://leetcode.com/problems/${slug}/,N,50.0%,Easy,80.0%,Array,all\n`;
}

function fixtureDir(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "csv-io-test-"));
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), content);
  }
  return dir;
}

describe("loadAllQuestions parallel CSV loading", () => {
  it("produces deterministic exact output across multiple CSVs", async () => {
    const dir = fixtureDir({
      "beta.csv": CSV_HEADER + csvRow(1, "Two Sum", "two-sum") + csvRow(2, "3Sum", "3sum"),
      "alpha.csv": CSV_HEADER + csvRow(3, " LRU Cache ", "lru-cache"),
    });
    try {
      const first = await loadAllQuestions(dir);
      const second = await loadAllQuestions(dir);
      assert.deepEqual(first, second, "repeated loads must be identical");
      assert.deepEqual(first.companies, ["alpha", "beta"], "companies in sorted file order");
      assert.equal(first.questions.length, 3);
      // rows for alpha (sorted first) come before beta rows
      assert.deepEqual(
        first.questions.map((q) => q.company),
        ["alpha", "beta", "beta"]
      );
      const twoSum = first.questions.find((q) => q.slug === "two-sum");
      assert.equal(twoSum?.link, "https://leetcode.com/problems/two-sum/");
      assert.equal(twoSum?.URL, "/problems/two-sum/");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("keeps leetcode URLs with query strings identical to new URL().pathname", async () => {
    const dir = fixtureDir({
      "gamma.csv":
        CSV_HEADER +
        "9,Tricky,https://leetcode.com/problems/tricky/?envType=list&envId=abc,N,50.0%,Easy,80.0%,Array,all\n",
    });
    try {
      const { questions } = await loadAllQuestions(dir);
      assert.equal(
        questions[0].URL,
        new URL("https://leetcode.com/problems/tricky/?envType=list&envId=abc").pathname
      );
      assert.equal(questions[0].URL, "/problems/tricky/");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("aggregates failures accurately when a CSV is malformed", async () => {
    const dir = fixtureDir({
      "good.csv": CSV_HEADER + csvRow(1, "Two Sum", "two-sum"),
      "broken.csv": 'ID,Title\n"unclosed-quote-is-not-closed',
    });
    try {
      await assert.rejects(loadAllQuestions(dir), (error: Error) => {
        assert.ok(error.message.includes("broken.csv"), error.message);
        assert.ok(!error.message.includes("good.csv"), error.message);
        return true;
      });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("company filter page rendering", () => {
  it("does not import getAllCompanyProfiles and renders capitalizeWords", () => {
    const source = fs.readFileSync("components/CompanyFilterPage.tsx", "utf8");
    assert.ok(!source.includes("getAllCompanyProfiles"), "getAllCompanyProfiles import remains");
    assert.ok(source.includes('import { capitalizeWords } from "@/utils/utils"'));
    assert.ok(source.includes("Promise.all(["));
  });

  it("capitalizeWords matches company-index displayName for every company", () => {
    const index = JSON.parse(fs.readFileSync("public/data/company-index.json", "utf8")) as Record<
      string,
      { displayName: string }
    >;
    const slugs = Object.keys(index);
    assert.ok(slugs.length >= 676, `expected at least 676 companies, got ${slugs.length}`);
    const mismatches = slugs.filter((slug) => capitalizeWords(slug) !== index[slug].displayName);
    assert.deepEqual(mismatches, []);
  });
});
