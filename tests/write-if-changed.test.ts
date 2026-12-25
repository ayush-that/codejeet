import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { writeIfChanged } from "../scripts/write-if-changed";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "codejeet-write-if-changed-"));

after(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("writeIfChanged", () => {
  it("creates a missing parent directory and writes a new file", async () => {
    const file = path.join(tempDir, "nested", "generated.ts");

    const wrote = await writeIfChanged(file, "first\n");

    assert.equal(wrote, true);
    assert.equal(fs.readFileSync(file, "utf8"), "first\n");
  });

  it("leaves an identical file and its mtime untouched", async () => {
    const file = path.join(tempDir, "unchanged.ts");
    fs.writeFileSync(file, "same\n");
    const past = new Date("2020-01-01T00:00:00Z");
    fs.utimesSync(file, past, past);
    const before = fs.statSync(file).mtimeMs;

    const wrote = await writeIfChanged(file, "same\n");

    assert.equal(wrote, false);
    assert.equal(fs.statSync(file).mtimeMs, before);
  });

  it("rewrites changed content", async () => {
    const file = path.join(tempDir, "changed.ts");
    fs.writeFileSync(file, "before\n");

    const wrote = await writeIfChanged(file, "after\n");

    assert.equal(wrote, true);
    assert.equal(fs.readFileSync(file, "utf8"), "after\n");
  });
});
