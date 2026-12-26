import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

describe("lazy dashboard topic dropdown", () => {
  it("keeps cmdk and popover imports out of the closed trigger module", () => {
    const source = fs.readFileSync("components/TopicDropdown.tsx", "utf8");
    assert.ok(!source.includes('from "@/components/ui/command"'), "static command import");
    assert.ok(!source.includes('from "@/components/ui/popover"'), "static popover import");
    assert.ok(!source.includes("cmdk"), "cmdk reference");
    assert.ok(source.includes('import("./TopicDropdownMenu")'), "dynamic menu import");
    assert.ok(source.includes("preloadTopicDropdownMenu"), "preload helper");

    const menu = fs.readFileSync("components/TopicDropdownMenu.tsx", "utf8");
    assert.ok(menu.includes('from "@/components/ui/command"'));
    assert.ok(menu.includes('from "@/components/ui/popover"'));
  });

  it("warms the chunk on hover and focus and opens on click", () => {
    const source = fs.readFileSync("components/TopicDropdown.tsx", "utf8");
    assert.ok(
      source.includes("onMouseEnter={() => void preloadTopicDropdownMenu().catch(() => {})}")
    );
    assert.ok(source.includes("onFocus={() => void preloadTopicDropdownMenu().catch(() => {})}"));
    assert.ok(source.includes("onClick={() => void openMenu()}"));
    assert.ok(source.includes("defaultOpen"));
  });

  it("exports an idempotent preload helper", async () => {
    const mod = await import("../components/TopicDropdown");
    assert.equal(typeof mod.preloadTopicDropdownMenu, "function");
    const first = mod.preloadTopicDropdownMenu();
    const second = mod.preloadTopicDropdownMenu();
    assert.equal(first, second, "preload must share one in-flight import");
    const loaded = await first;
    assert.equal(typeof loaded.default, "function");
  });

  it("clears a rejected load so the next preload retries", async () => {
    const mod = await import("../components/TopicDropdown");
    type MenuModule = typeof import("../components/TopicDropdownMenu");
    const fakeModule = { default: () => null } as unknown as MenuModule;

    let calls = 0;
    const load = mod.createMenuLoader(() => {
      calls += 1;
      return calls === 1 ? Promise.reject(new Error("chunk failed")) : Promise.resolve(fakeModule);
    });

    await assert.rejects(load(), /chunk failed/);
    assert.equal(
      await load(),
      fakeModule,
      "a later call must retry rather than reuse the rejection"
    );
    assert.equal(await load(), fakeModule, "a resolved load stays cached");
    assert.equal(calls, 2);
  });

  it("cancels a pending open when dismissed before the chunk resolves", async () => {
    const mod = await import("../components/TopicDropdown");
    const tracker = mod.createPendingOpenTracker();

    // click starts a pending open; load resolves while still focused
    tracker.markPending();
    assert.equal(tracker.consume(), true, "undismissed click opens the menu");

    // Escape or blur before resolution mounts the menu closed instead
    tracker.markPending();
    tracker.cancel();
    assert.equal(tracker.consume(), false, "dismissed click mounts the menu closed");

    // a consumed or never-started click stays closed
    assert.equal(tracker.consume(), false);

    // cancel is idempotent and a later click can still open
    tracker.cancel();
    tracker.markPending();
    assert.equal(tracker.consume(), true);

    // component wires the tracker to blur, Escape, unmount, and initialOpen
    const source = fs.readFileSync("components/TopicDropdown.tsx", "utf8");
    assert.ok(source.includes("onBlur={() => pendingOpen.cancel()}"));
    assert.ok(source.includes('if (event.key === "Escape") pendingOpen.cancel()'));
    assert.ok(source.includes("defaultOpen={initialOpen}"));
    assert.ok(source.includes("setInitialOpen(shouldOpen)"));
  });

  it("renders the closed trigger and badges without the menu chunk", async () => {
    const { default: TopicDropdown } = await import("../components/TopicDropdown");
    const html = renderToStaticMarkup(
      createElement(TopicDropdown, {
        options: ["Array", "Graph"],
        selectedOptions: ["Array"],
        setSelectedOptions: () => {},
        placeholder: "Topics",
      })
    );
    assert.ok(html.includes('role="combobox"'), html);
    assert.ok(html.includes('aria-expanded="false"'), html);
    assert.ok(html.includes("1 selected"));
    assert.ok(html.includes("Array"));
    assert.ok(!html.includes("cmdk"), "server HTML should not include the command palette");
  });
});
