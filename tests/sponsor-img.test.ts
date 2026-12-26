import assert from "node:assert/strict";
import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it } from "node:test";
import { ContentSponsor, QuestionTableSponsor, SponsorTopBar } from "../components/AdPlacements";

const adPlacementsSource = fs.readFileSync("components/AdPlacements.tsx", "utf8");
const cornerSponsorSource = fs.readFileSync("components/CornerSponsor.tsx", "utf8");

describe("sponsor logo images", () => {
  it("does not import next/image in root layout sponsor components", () => {
    assert.ok(!adPlacementsSource.includes('from "next/image"'));
    assert.ok(!cornerSponsorSource.includes('from "next/image"'));
  });

  it("renders native asynchronously decoded sponsor images", () => {
    for (const element of [
      createElement(SponsorTopBar),
      createElement(QuestionTableSponsor),
      createElement(ContentSponsor),
    ]) {
      const html = renderToStaticMarkup(element);
      assert.ok(html.includes("<img"), html);
      assert.ok(html.includes('src="/sponsors/chadrouter.svg"'), html);
      assert.ok(html.includes("width="), html);
      assert.ok(html.includes("height="), html);
      assert.ok(html.includes('decoding="async"'), html);
    }
  });
});
