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

  it("rejects zero-width or zero-height PNG headers", () => {
    const header = (width: number, height: number) => {
      const buf = Buffer.alloc(24);
      buf.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
      buf.write("IHDR", 12, "ascii");
      buf.writeUInt32BE(width, 16);
      buf.writeUInt32BE(height, 20);
      return buf;
    };
    assert.equal(readPngDimensions(header(0, 100)), null);
    assert.equal(readPngDimensions(header(100, 0)), null);
    assert.deepEqual(readPngDimensions(header(1202, 184)), { width: 1202, height: 184 });
  });

  it("resolves every local markdown image reference to baked dimensions", () => {
    let checked = 0;
    for (const chapter of SYSTEM_DESIGN_CHAPTERS) {
      const refs = chapter.content.match(/<img\s+[^>]*src=["']([^"']+)["']/g) ?? [];
      for (const tag of refs) {
        const src = tag.match(/src=["']([^"']+)["']/)?.[1] ?? "";
        if (/^([a-z]+:)?\/\//i.test(src) || src.startsWith("/")) continue;
        const normalized = src.replace(/^\.\/?/, "");
        if (!normalized.toLowerCase().endsWith(".png")) continue;
        assert.ok(
          chapter.imageDimensions?.[normalized],
          `${chapter.slug}: markdown ref ${normalized} missing baked dimensions`
        );
        checked++;
      }
    }
    assert.ok(checked >= 100, `expected at least 100 markdown image refs, checked ${checked}`);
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
