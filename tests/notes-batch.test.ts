import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { updateUserNotesBatch } from "../utils/notesUtils";

async function withFetch<T>(fetchImpl: typeof fetch, run: () => Promise<T>): Promise<T> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchImpl;
  try {
    return await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

describe("updateUserNotesBatch", () => {
  it("sends one request", async () => {
    const calls: { input: unknown; init?: RequestInit }[] = [];

    const result = await withFetch(
      async (input, init) => {
        calls.push({ input, init });
        return Response.json({ ok: true });
      },
      () =>
        updateUserNotesBatch([
          { slug: "two-sum", note: "map" },
          { slug: "three-sum", note: "" },
        ])
    );

    assert.equal(result, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.input, "/api/notes");
    assert.equal(calls[0]?.init?.method, "POST");
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
      entries: [
        { slug: "two-sum", note: "map" },
        { slug: "three-sum", note: "" },
      ],
    });
  });

  it("returns false when fetch throws", async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      const result = await withFetch(
        async () => {
          throw new Error("socket hang up");
        },
        () => updateUserNotesBatch([{ slug: "two-sum", note: "map" }])
      );
      assert.equal(result, false);
    } finally {
      console.error = originalError;
    }
  });
});
