import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { handleNotesGet, handleNotesPost, type NotesApiDependencies } from "../lib/notes-api";

function dependencies(overrides: Partial<NotesApiDependencies> = {}): NotesApiDependencies {
  return {
    getUserId: async () => "user_123",
    listNotes: async () => ({
      notes: { "two-sum": "Use a map" },
      updatedAt: { "two-sum": "2026-06-03T10:00:00.000Z" },
    }),
    setNote: async () => {},
    setNoteBatch: async () => {},
    now: () => "2026-06-04T10:00:00.000Z",
    readOnly: false,
    ...overrides,
  };
}

describe("notes API", () => {
  it("returns empty maps to signed-out readers", async () => {
    const response = await handleNotesGet(dependencies({ getUserId: async () => null }));
    assert.deepEqual(await response.json(), { notes: {}, updatedAt: {} });
  });

  it("returns authenticated notes", async () => {
    const response = await handleNotesGet(dependencies());
    assert.deepEqual(await response.json(), {
      notes: { "two-sum": "Use a map" },
      updatedAt: { "two-sum": "2026-06-03T10:00:00.000Z" },
      serverTime: "2026-06-04T10:00:00.000Z",
    });
  });

  it("rejects signed-out mutations", async () => {
    const response = await handleNotesPost(
      new Request("https://codejeet.com/api/notes", {
        method: "POST",
        body: JSON.stringify({ slug: "two-sum", note: "Use a map" }),
      }),
      dependencies({ getUserId: async () => null })
    );
    assert.equal(response.status, 401);
  });

  it("rejects invalid JSON and invalid note payloads", async () => {
    const invalidJson = await handleNotesPost(
      new Request("https://codejeet.com/api/notes", { method: "POST", body: "{" }),
      dependencies()
    );
    assert.equal(invalidJson.status, 400);
    assert.equal(await invalidJson.text(), "Invalid JSON");

    const invalidBody = await handleNotesPost(
      new Request("https://codejeet.com/api/notes", {
        method: "POST",
        body: JSON.stringify({ slug: "", note: "Use a map" }),
      }),
      dependencies()
    );
    assert.equal(invalidBody.status, 400);
    assert.equal(await invalidBody.text(), "Invalid slug");
  });

  it("writes normalized notes with the server timestamp", async () => {
    const writes: unknown[][] = [];
    const response = await handleNotesPost(
      new Request("https://codejeet.com/api/notes", {
        method: "POST",
        body: JSON.stringify({ slug: "two-sum", note: "  Use a map  " }),
      }),
      dependencies({
        setNote: async (...args) => {
          writes.push(args);
        },
      })
    );

    assert.deepEqual(await response.json(), { ok: true });
    assert.deepEqual(writes, [["user_123", "two-sum", "Use a map", "2026-06-04T10:00:00.000Z"]]);
  });

  it("accepts a 500-entry batch", async () => {
    const entries = Array.from({ length: 500 }, (_, index) => ({
      slug: `problem-${index}`,
      note: "keep",
    }));
    const writes: unknown[][] = [];
    const response = await handleNotesPost(
      new Request("https://codejeet.com/api/notes", {
        method: "POST",
        body: JSON.stringify({ entries }),
      }),
      dependencies({
        setNoteBatch: async (...args) => {
          writes.push(args);
        },
      })
    );

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal(writes.length, 1);
    const written = writes[0]?.[1] as { slug: string }[];
    assert.equal(written.length, 500);
    assert.equal(written[0]?.slug, "problem-0");
    assert.equal(written[499]?.slug, "problem-499");
  });

  it("rejects a 501-entry batch without writing", async () => {
    const writes: unknown[][] = [];
    const response = await handleNotesPost(
      new Request("https://codejeet.com/api/notes", {
        method: "POST",
        body: JSON.stringify({
          entries: Array.from({ length: 501 }, (_, index) => ({
            slug: `problem-${index}`,
            note: "keep",
          })),
        }),
      }),
      dependencies({
        setNote: async (...args) => {
          writes.push(args);
        },
        setNoteBatch: async (...args) => {
          writes.push(args);
        },
      })
    );

    assert.equal(response.status, 400);
    assert.equal(await response.text(), "Invalid entries");
    assert.deepEqual(writes, []);
  });

  it("dedupes a batch and keeps the last normalized note", async () => {
    const writes: unknown[][] = [];
    const response = await handleNotesPost(
      new Request("https://codejeet.com/api/notes", {
        method: "POST",
        body: JSON.stringify({
          entries: [
            { slug: "two-sum", note: "first" },
            { slug: "three-sum", note: "  keep  " },
            { slug: "two-sum", note: "  last  " },
            { slug: "four-sum", note: "   " },
          ],
        }),
      }),
      dependencies({
        setNoteBatch: async (...args) => {
          writes.push(args);
        },
      })
    );

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.deepEqual(writes, [
      [
        "user_123",
        [
          { slug: "three-sum", note: "keep" },
          { slug: "two-sum", note: "last" },
          { slug: "four-sum", note: "" },
        ],
        "2026-06-04T10:00:00.000Z",
      ],
    ]);
  });

  it("accepts an empty batch without querying", async () => {
    const writes: unknown[][] = [];
    const response = await handleNotesPost(
      new Request("https://codejeet.com/api/notes", {
        method: "POST",
        body: JSON.stringify({ entries: [] }),
      }),
      dependencies({
        setNote: async (...args) => {
          writes.push(args);
        },
        setNoteBatch: async (...args) => {
          writes.push(args);
        },
      })
    );

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.deepEqual(writes, []);
  });

  it("rejects invalid batch slugs before writing", async () => {
    const writes: unknown[][] = [];
    const deps = dependencies({
      setNote: async (...args) => {
        writes.push(args);
      },
      setNoteBatch: async (...args) => {
        writes.push(args);
      },
    });
    const bodies = [
      { entries: {} },
      { entries: [{ slug: "", note: "keep" }] },
      { entries: [{ slug: 1, note: "keep" }] },
      { entries: [{ slug: "x".repeat(257), note: "keep" }] },
      { entries: [{ slug: "two-sum", note: 1 }] },
      { entries: [{ slug: "two-sum", note: "x".repeat(2101) }] },
      { entries: [null] },
    ];

    for (const body of bodies) {
      const response = await handleNotesPost(
        new Request("https://codejeet.com/api/notes", {
          method: "POST",
          body: JSON.stringify(body),
        }),
        deps
      );
      assert.equal(response.status, 400);
    }
    assert.deepEqual(writes, []);
  });

  it("keeps reads available while mutations are frozen", async () => {
    const deps = dependencies({ readOnly: true });
    const getResponse = await handleNotesGet(deps);
    const postResponse = await handleNotesPost(
      new Request("https://codejeet.com/api/notes", {
        method: "POST",
        body: JSON.stringify({ slug: "two-sum", note: "Use a map" }),
      }),
      deps
    );

    assert.equal(getResponse.status, 200);
    assert.equal(postResponse.status, 503);
    assert.equal(postResponse.headers.get("retry-after"), "60");
  });
});
