import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ICONS = [
  { file: "app/icon.png", width: 512, height: 512, maxBytes: 70_000 },
  { file: "app/apple-icon.png", width: 180, height: 180, maxBytes: 20_000 },
  { file: "public/logo.png", width: 512, height: 512, maxBytes: 70_000 },
];

describe("site icon budgets", () => {
  for (const icon of ICONS) {
    it(`${icon.file} keeps exact dimensions within the compressed byte budget`, () => {
      const bytes = fs.readFileSync(icon.file);
      assert.ok(bytes.subarray(0, 8).equals(PNG_MAGIC), `${icon.file} is not a PNG`);
      assert.equal(bytes.readUInt32BE(16), icon.width);
      assert.equal(bytes.readUInt32BE(20), icon.height);
      assert.ok(
        bytes.length <= icon.maxBytes,
        `${icon.file} is ${bytes.length} bytes, above ${icon.maxBytes}`
      );
    });
  }
});
