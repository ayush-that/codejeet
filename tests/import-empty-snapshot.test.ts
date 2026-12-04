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
