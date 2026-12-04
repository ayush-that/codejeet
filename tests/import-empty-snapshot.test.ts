import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { parse } from "csv-parse/sync";
import { importCompanies } from "../scripts/import-liquidslr.mjs";

const HEADER = "ID,URL,Title,Difficulty,Acceptance %,Frequency %,Topics,Timeframe";
const ROW = '1,https://leetcode.com/problems/two-sum,Two Sum,Easy,55.0%,12.0%,"Math, String",all';
const BROKEN = 'ID,URL,Title\n1,https://leetcode.com/problems/two-sum,"Two Sum\n';

const readRows = (raw: string) =>
  parse<Record<string, string>>(raw, {
    columns: true,
    skip_empty_lines: true,
    relax_column_count: true,
    bom: true,
    trim: false,
  });

describe("importCompanies with an empty snapshot company", () => {
  it("keeps existing rows when the snapshot folder has no data rows", async () => {
    const companiesDir = await mkdtemp(path.join(tmpdir(), "codejeet-companies-"));
    const liquidDir = await mkdtemp(path.join(tmpdir(), "codejeet-liquid-"));
    try {
      await writeFile(path.join(companiesDir, "acme.csv"), `${HEADER}\n${ROW}\n`, "utf8");

      // liquidslr ships several company folders whose CSVs are header-only.
      const folder = path.join(liquidDir, "Acme");
      await mkdir(folder);
      await writeFile(
        path.join(folder, "5. All.csv"),
        "Difficulty,Title,Frequency,Acceptance Rate,Link\n",
        "utf8"
      );

      importCompanies({ companiesDir, liquidDir });

      const rows = readRows(await readFile(path.join(companiesDir, "acme.csv"), "utf8"));
      assert.equal(rows.length, 1);
      assert.equal(rows[0].ID, "1");
      assert.equal(rows[0].Title, "Two Sum");
      assert.equal(rows[0].Topics, "Math, String");
      assert.equal(rows[0].Timeframe, "all");
      assert.equal(rows[0]["Acceptance %"], "");
    } finally {
      await rm(companiesDir, { recursive: true, force: true });
      await rm(liquidDir, { recursive: true, force: true });
    }
  });

  it("keeps the recency bucket of the rows it keeps", async () => {
    const companiesDir = await mkdtemp(path.join(tmpdir(), "codejeet-companies-"));
    const liquidDir = await mkdtemp(path.join(tmpdir(), "codejeet-liquid-"));
    try {
      const recent =
        '1,https://leetcode.com/problems/two-sum,Two Sum,Easy,,12.0%,"Math, String",30_days';
      const older =
        "2,https://leetcode.com/problems/add-two-numbers,Add Two Numbers,Medium,,8.0%,Linked List,3_months";
      const bucketless =
        "3,https://leetcode.com/problems/valid-parentheses,Valid Parentheses,Easy,,5.0%,Stack,";
      await writeFile(
        path.join(companiesDir, "acme.csv"),
        `${HEADER}\n${recent}\n${older}\n${bucketless}\n`,
        "utf8"
      );

      const folder = path.join(liquidDir, "Acme");
      await mkdir(folder);
      await writeFile(
        path.join(folder, "5. All.csv"),
        "Difficulty,Title,Frequency,Acceptance Rate,Link\n",
        "utf8"
      );

      importCompanies({ companiesDir, liquidDir });

      const rows = readRows(await readFile(path.join(companiesDir, "acme.csv"), "utf8"));
      assert.deepEqual(
        rows.map((row) => row.Timeframe),
        ["30_days", "3_months", "all"]
      );
    } finally {
      await rm(companiesDir, { recursive: true, force: true });
      await rm(liquidDir, { recursive: true, force: true });
    }
  });

  it("counts every company and row in the import report", async () => {
    const companiesDir = await mkdtemp(path.join(tmpdir(), "codejeet-companies-"));
    const liquidDir = await mkdtemp(path.join(tmpdir(), "codejeet-liquid-"));
    const logs: string[] = [];
    const originalLog = console.log;
    console.log = (...args: unknown[]) => {
      logs.push(args.map(String).join(" "));
    };
    try {
      // Kept: we have it, the snapshot does not.
      await writeFile(path.join(companiesDir, "kept.csv"), `${HEADER}\n${ROW}\n`, "utf8");
      // Kept from an empty snapshot: both sides have it, the snapshot has no rows.
      await writeFile(path.join(companiesDir, "blank-snapshot.csv"), `${HEADER}\n${ROW}\n`, "utf8");
      // Empty on both sides.
      await writeFile(path.join(companiesDir, "blank-both.csv"), `${HEADER}\n`, "utf8");
      // Refreshed: the snapshot has rows.
      await writeFile(path.join(companiesDir, "refreshed.csv"), `${HEADER}\n${ROW}\n`, "utf8");

      const emptyHeader = "Difficulty,Title,Frequency,Acceptance Rate,Link\n";
      for (const folderName of ["Blank Snapshot", "Blank Both"]) {
        const folder = path.join(liquidDir, folderName);
        await mkdir(folder);
        await writeFile(path.join(folder, "5. All.csv"), emptyHeader, "utf8");
      }
      const refreshed = path.join(liquidDir, "Refreshed");
      await mkdir(refreshed);
      await writeFile(
        path.join(refreshed, "5. All.csv"),
        "Difficulty,Title,Frequency,Acceptance Rate,Link,Topics\n" +
          "MEDIUM,Add Two Numbers,42.0,0.5,https://leetcode.com/problems/add-two-numbers,Linked List\n",
        "utf8"
      );

      importCompanies({ companiesDir, liquidDir });

      const report = logs.join("\n");
      assert.match(
        report,
        /Companies: 4 \(refreshed 1, kept 1, new 0, unreadable 0, kept-empty-snapshot 1, empty-both 1\)/
      );
      assert.match(report, /Total rows: 3/);
    } finally {
      console.log = originalLog;
      await rm(companiesDir, { recursive: true, force: true });
      await rm(liquidDir, { recursive: true, force: true });
    }
  });

  it("leaves an unreadable file unchanged when the snapshot folder is empty", async () => {
    const companiesDir = await mkdtemp(path.join(tmpdir(), "codejeet-companies-"));
    const liquidDir = await mkdtemp(path.join(tmpdir(), "codejeet-liquid-"));
    try {
      await writeFile(path.join(companiesDir, "acme.csv"), BROKEN, "utf8");

      const folder = path.join(liquidDir, "Acme");
      await mkdir(folder);
      await writeFile(
        path.join(folder, "5. All.csv"),
        "Difficulty,Title,Frequency,Acceptance Rate,Link\n",
        "utf8"
      );

      importCompanies({ companiesDir, liquidDir });

      assert.equal(await readFile(path.join(companiesDir, "acme.csv"), "utf8"), BROKEN);
    } finally {
      await rm(companiesDir, { recursive: true, force: true });
      await rm(liquidDir, { recursive: true, force: true });
    }
  });

  it("still refreshes a company when the snapshot has rows", async () => {
    const companiesDir = await mkdtemp(path.join(tmpdir(), "codejeet-companies-"));
    const liquidDir = await mkdtemp(path.join(tmpdir(), "codejeet-liquid-"));
    try {
      await writeFile(path.join(companiesDir, "acme.csv"), `${HEADER}\n${ROW}\n`, "utf8");

      const folder = path.join(liquidDir, "Acme");
      await mkdir(folder);
      await writeFile(
        path.join(folder, "5. All.csv"),
        "Difficulty,Title,Frequency,Acceptance Rate,Link,Topics\n" +
          "MEDIUM,Add Two Numbers,42.0,0.5,https://leetcode.com/problems/add-two-numbers,Linked List\n",
        "utf8"
      );

      importCompanies({ companiesDir, liquidDir });

      const rows = readRows(await readFile(path.join(companiesDir, "acme.csv"), "utf8"));
      assert.equal(rows.length, 1);
      assert.equal(rows[0].Title, "Add Two Numbers");
      assert.equal(rows[0].Difficulty, "Medium");
      assert.equal(rows[0].Topics, "Linked List");
    } finally {
      await rm(companiesDir, { recursive: true, force: true });
      await rm(liquidDir, { recursive: true, force: true });
    }
  });
});
