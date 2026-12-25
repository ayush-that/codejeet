import assert from "node:assert/strict";
import test from "node:test";
import { imageConfigDefault } from "next/dist/shared/lib/image-config";
import { ImageConfigContext } from "next/dist/shared/lib/image-config-context.shared-runtime";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SystemDesignPreview } from "../components/HomePreview";

const config = { ...imageConfigDefault, remotePatterns: [{ hostname: "i.ytimg.com" }] };
const render = (props: { active?: boolean }) =>
  renderToStaticMarkup(
    createElement(
      ImageConfigContext.Provider,
      { value: config },
      createElement(() => SystemDesignPreview(props))
    )
  );

test("hidden system design preview renders no images but keeps their boxes", () => {
  const html = render({ active: false });
  assert.doesNotMatch(html, /<img|i\.ytimg\.com|single-server\.png/);
  assert.match(html, /aspect-video/);
  assert.match(html, /aspect-\[4\/3\]/);
});

test("active system design preview renders both images", () => {
  for (const props of [{}, { active: true }]) {
    const html = render(props);
    assert.equal(html.match(/<img/g)?.length, 2);
    assert.match(html, /i\.ytimg\.com/);
    assert.match(html, /single-server\.png/);
  }
});
