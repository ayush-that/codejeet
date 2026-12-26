import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { SYSTEM_DESIGN_CHAPTERS } from "../lib/system-design/generated";
import { readPngDimensions } from "../scripts/build-system-design";

const CONTENT_ROOT = path.join(process.cwd(), "public", "system-design");

function collectPngs(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectPngs(p));
    else if (entry.name.toLowerCase().endsWith(".png")) out.push(p);
  }
  return out;
}

describe("system design images", () => {
  it("bakes exact dimensions for every bundled PNG", () => {
    let checked = 0;
    for (const chapter of SYSTEM_DESIGN_CHAPTERS) {
      const imagesDir = path.join(CONTENT_ROOT, chapter.folder, "images");
      if (!fs.existsSync(imagesDir)) continue;
      for (const file of fs.readdirSync(imagesDir)) {
        if (!file.toLowerCase().endsWith(".png")) continue;
        const key = `images/${file}`;
        const baked = chapter.imageDimensions?.[key];
        assert.ok(baked, `${chapter.folder}/${key} missing baked dimensions`);
        const dims = readPngDimensions(fs.readFileSync(path.join(imagesDir, file)));
        assert.ok(dims, `${chapter.folder}/${key} has invalid PNG header`);
        assert.equal(dims.width, baked.width, `${chapter.folder}/${key} width`);
        assert.equal(dims.height, baked.height, `${chapter.folder}/${key} height`);
        checked++;
      }
    }
    assert.ok(checked >= 138, `expected at least 138 PNGs, checked ${checked}`);
  });

  it("rejects non-PNG buffers in readPngDimensions", () => {
    assert.equal(readPngDimensions(Buffer.alloc(0)), null);
    assert.equal(readPngDimensions(Buffer.from("not a png at all, definitely")), null);
  });

  it("stays below the compressed size budget", () => {
    const files = collectPngs(CONTENT_ROOT);
    const total = files.reduce((sum, file) => sum + fs.statSync(file).size, 0);
    assert.ok(files.length >= 138, `expected at least 138 PNGs, found ${files.length}`);
    assert.ok(
      total <= 12 * 1024 * 1024,
      `system-design PNGs total ${total} bytes, budget ${12 * 1024 * 1024}`
    );
  });

  it("uses baked dimensions in the chapter image renderer", () => {
    const source = fs.readFileSync("app/system-design/[slug]/page.tsx", "utf8");
    assert.ok(source.includes("chapter.imageDimensions?.[normalized]"));
    assert.ok(source.includes("width={dims?.width ?? 800}"));
    assert.ok(source.includes("height={dims?.height ?? 600}"));
    assert.ok(source.includes('sizes="(max-width: 1024px) 100vw, 768px"'));
  });
});
