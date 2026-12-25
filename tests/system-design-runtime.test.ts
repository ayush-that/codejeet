import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { imageConfigDefault } from "next/dist/shared/lib/image-config";
import { ImageConfigContext } from "next/dist/shared/lib/image-config-context.shared-runtime";
import { extractYouTubeVideoId, toYouTubeEmbedUrl, toYouTubeThumbnailUrl } from "../lib/youtube";
import YouTubeEmbed from "../components/YouTubeEmbed";
import { resolveActiveHeadingId } from "../lib/toc";

const imageConfig = {
  ...imageConfigDefault,
  remotePatterns: [{ hostname: "i.ytimg.com" }],
};

describe("YouTube helpers", () => {
  it("extracts video IDs from watch, short, embed, and youtu.be URLs", () => {
    assert.equal(
      extractYouTubeVideoId("https://www.youtube.com/watch?v=tjubQ97lxA4"),
      "tjubQ97lxA4"
    );
    assert.equal(extractYouTubeVideoId("https://youtu.be/DwqTon7ZS_s?t=12"), "DwqTon7ZS_s");
    assert.equal(
      extractYouTubeVideoId("https://www.youtube.com/shorts/lFeYU31TnQ8"),
      "lFeYU31TnQ8"
    );
    assert.equal(extractYouTubeVideoId("https://www.youtube.com/embed/jPKTo1iGQiE"), "jPKTo1iGQiE");
    assert.equal(extractYouTubeVideoId("  "), null);
    assert.equal(extractYouTubeVideoId("https://example.com/video"), null);
  });

  it("builds embed and thumbnail URLs", () => {
    assert.equal(toYouTubeEmbedUrl("tjubQ97lxA4"), "https://www.youtube.com/embed/tjubQ97lxA4");
    assert.equal(
      toYouTubeEmbedUrl("tjubQ97lxA4", { autoplay: true }),
      "https://www.youtube.com/embed/tjubQ97lxA4?autoplay=1&rel=0"
    );
    assert.equal(
      toYouTubeThumbnailUrl("tjubQ97lxA4"),
      "https://i.ytimg.com/vi/tjubQ97lxA4/hqdefault.jpg"
    );
  });
});

describe("YouTubeEmbed facade", () => {
  it("renders a click-to-load thumbnail button without an eager iframe", () => {
    const html = renderToStaticMarkup(
      createElement(
        ImageConfigContext.Provider,
        { value: imageConfig },
        createElement(YouTubeEmbed, {
          videoId: "tjubQ97lxA4",
          title: "Chapter 1: Scale from Zero to Millions of Users",
        })
      )
    );
    assert.doesNotMatch(html, /<iframe/i);
    assert.match(html, /<button/i);
    assert.match(html, /Play video: Chapter 1: Scale from Zero to Millions of Users/);
    assert.match(html, /i\.ytimg\.com/);
  });
});

describe("TOC resolveActiveHeadingId", () => {
  const ids = ["intro", "sec-1", "sec-2", "sec-3"];

  it("defaults to the first heading when all visible headings are below the top threshold", () => {
    const visibleTops = new Map<string, number>([
      ["intro", 160],
      ["sec-1", 420],
    ]);
    assert.equal(resolveActiveHeadingId(ids, visibleTops, [], ""), "intro");
  });

  it("selects the heading straddling the top threshold", () => {
    const visibleTops = new Map<string, number>([
      ["sec-1", 80],
      ["sec-2", 500],
    ]);
    assert.equal(resolveActiveHeadingId(ids, visibleTops, [], "intro"), "sec-1");
  });

  it("selects the heading immediately preceding the first visible heading below threshold", () => {
    const visibleTops = new Map<string, number>([["sec-2", 240]]);
    assert.equal(resolveActiveHeadingId(ids, visibleTops, [], "intro"), "sec-1");
  });

  it("keeps the exited top heading active inside a long section with no visible headings", () => {
    const visibleTops = new Map<string, number>();
    assert.equal(
      resolveActiveHeadingId(ids, visibleTops, [{ id: "sec-1", top: -40 }], "sec-1"),
      "sec-1"
    );
  });

  it("moves back to the previous heading when scrolling up pushes a heading out the bottom", () => {
    const visibleTops = new Map<string, number>();
    assert.equal(
      resolveActiveHeadingId(ids, visibleTops, [{ id: "sec-2", top: 920 }], "sec-2"),
      "sec-1"
    );
  });

  it("handles instant hash jumps past earlier headings", () => {
    const visibleTops = new Map<string, number>([["sec-3", 120]]);
    assert.equal(resolveActiveHeadingId(ids, visibleTops, [], "intro"), "sec-2");
  });
});
