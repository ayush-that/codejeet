import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import React, { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { imageConfigDefault } from "next/dist/shared/lib/image-config";
import { ImageConfigContext } from "next/dist/shared/lib/image-config-context.shared-runtime";
import { extractYouTubeVideoId, toYouTubeEmbedUrl, toYouTubeThumbnailUrl } from "../lib/youtube";
import YouTubeEmbed from "../components/YouTubeEmbed";
import { resolveActiveHeadingFromPositions, resolveActiveHeadingId } from "../lib/toc";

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
  it("renders a click-to-load thumbnail button and swaps to an autoplay iframe on click", () => {
    const props = {
      videoId: "tjubQ97lxA4",
      title: "Chapter 1: Scale from Zero to Millions of Users",
    };

    const initialHtml = renderToStaticMarkup(
      createElement(
        ImageConfigContext.Provider,
        { value: imageConfig },
        createElement(YouTubeEmbed, props)
      )
    );
    assert.doesNotMatch(initialHtml, /<iframe/i);
    assert.match(initialHtml, /<button/i);
    assert.match(initialHtml, /Play video: Chapter 1: Scale from Zero to Millions of Users/);
    assert.match(initialHtml, /i\.ytimg\.com/);

    let state = false;
    const useStateMock = mock.method(React, "useState", () => [
      state,
      (next: boolean | ((prev: boolean) => boolean)) => {
        state = typeof next === "function" ? next(state) : next;
      },
    ]);
    try {
      const buttonEl = YouTubeEmbed(props) as ReactElement<{ onClick?: () => void }>;
      assert.equal(buttonEl.type, "button");
      assert.equal(typeof buttonEl.props.onClick, "function");
      buttonEl.props.onClick?.();
      assert.equal(state, true);

      const playingHtml = renderToStaticMarkup(YouTubeEmbed(props));
      assert.doesNotMatch(playingHtml, /<button/i);
      assert.match(playingHtml, /<iframe/i);
      assert.match(
        playingHtml,
        /src="https:\/\/www\.youtube\.com\/embed\/tjubQ97lxA4\?autoplay=1&amp;rel=0"/
      );
      assert.match(playingHtml, /title="Chapter 1: Scale from Zero to Millions of Users"/);
    } finally {
      useStateMock.mock.restore();
    }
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

  it("resolves skipped headings after a large jump into a long section with no visible heading", () => {
    const positions = [
      { id: "intro", top: -3200 },
      { id: "sec-1", top: -1800 },
      { id: "sec-2", top: -400 },
      { id: "sec-3", top: 1400 },
    ];
    assert.equal(resolveActiveHeadingFromPositions(positions), "sec-2");
  });
});
