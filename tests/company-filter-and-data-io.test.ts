import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { loadAllQuestions } from "../lib/data";
import { loadCompanyProfileAndFilterType } from "../components/CompanyFilterPage";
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
  });

  it("capitalizes every committed company slug and matches generated display names", () => {
    const csvSlugs = fs
      .readdirSync("data/companies")
      .filter((file) => file.toLowerCase().endsWith(".csv"))
      .map((file) => file.replace(/\.csv$/i, ""));
    assert.ok(csvSlugs.length >= 676, `expected at least 676 company CSVs, got ${csvSlugs.length}`);
    for (const slug of csvSlugs) {
      const name = capitalizeWords(slug);
      assert.ok(
        typeof name === "string" && name.trim().length > 0,
        `empty display name for ${slug}`
      );
    }

    const indexPath = "public/data/company-index.json";
    if (!fs.existsSync(indexPath)) return;
    const index = JSON.parse(fs.readFileSync(indexPath, "utf8")) as Record<
      string,
      { displayName: string }
    >;
    const mismatches = Object.keys(index).filter(
      (slug) => capitalizeWords(slug) !== index[slug].displayName
    );
    assert.deepEqual(mismatches, []);
  });
});

describe("normalizeUrl dot-segment parity with new URL", () => {
  it("matches new URL().pathname for literal and encoded dot segments", async () => {
    const urls = [
      "https://leetcode.com/problems/../two-sum/",
      "https://leetcode.com/problems/%2e%2e/two-sum/",
      "https://leetcode.com/problems/./two-sum/",
      "https://leetcode.com/problems/two-sum/",
      "https://leetcode.com/problems/two-sum/?envType=study-plan-v2",
    ];
    const rows = urls
      .map((url, i) => `${i + 1},T${i + 1},${url},N,50.0%,Easy,80.0%,Array,all\n`)
      .join("");
    const dir = fixtureDir({ "acme.csv": CSV_HEADER + rows });
    try {
      const { questions } = await loadAllQuestions(dir);
      for (const [i, url] of urls.entries()) {
        const expected = `https://leetcode.com${new URL(url).pathname}`;
        assert.equal(questions[i].link, expected, `mismatch for ${url}`);
        assert.equal(questions[i].URL, new URL(url).pathname, `mismatch for ${url}`);
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("loadCompanyProfileAndFilterType", () => {
  const profile = { displayName: "Acme", questions: [], slug: "acme" } as never;

  function controllable<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: Error) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  }

  it("starts both lookups before either resolves", async () => {
    const started: string[] = [];
    const profileCtl = controllable<typeof profile>();
    const filterCtl = controllable<"topic">();
    const resultPromise = loadCompanyProfileAndFilterType("acme", "array", {
      getCompanyProfile: async () => {
        started.push("profile");
        return profileCtl.promise;
      },
      resolveFilterType: async () => {
        started.push("filter");
        return filterCtl.promise;
      },
    });
    assert.deepEqual(started.sort(), ["filter", "profile"]);
    profileCtl.resolve(profile);
    filterCtl.resolve("topic");
    const result = await resultPromise;
    assert.equal(result?.profile, profile);
    assert.equal(result?.filterType, "topic");
  });

  it("returns null for an unknown company without unhandled rejection when the filter lookup rejects", async () => {
    const result = await loadCompanyProfileAndFilterType("unknown", "array", {
      getCompanyProfile: async () => null,
      resolveFilterType: async () => {
        throw new Error("filter boom");
      },
    });
    assert.equal(result, null);
    await new Promise((resolve) => setImmediate(resolve));
  });

  it("surfaces the filter lookup rejection for a known company", async () => {
    await assert.rejects(
      loadCompanyProfileAndFilterType("acme", "array", {
        getCompanyProfile: async () => profile,
        resolveFilterType: async () => {
          throw new Error("filter boom");
        },
      }),
      /filter boom/
    );
  });
});
