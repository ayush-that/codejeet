import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { updateQuestionProgressBatch } from "../utils/progressUtils";

async function withFetch<T>(fetchImpl: typeof fetch, run: () => Promise<T>): Promise<T> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchImpl;
  try {
    return await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

describe("progress utils", () => {
  it("posts one batch payload", async () => {
    const calls: { input: unknown; init?: RequestInit }[] = [];

    const result = await withFetch(
      async (input, init) => {
        calls.push({ input, init });
        return Response.json({ ok: true });
      },
      () =>
        updateQuestionProgressBatch([
          { slug: "two-sum", completed: true },
          { slug: "three-sum", completed: false },
        ])
    );

    assert.equal(result, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.input, "/api/progress");
    assert.equal(calls[0]?.init?.method, "POST");
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
      entries: [
        { slug: "two-sum", completed: true },
        { slug: "three-sum", completed: false },
      ],
    });
  });

  it("returns false when the connection drops", async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      const result = await withFetch(
        async () => {
          throw new Error("socket hang up");
        },
        () => updateQuestionProgressBatch([{ slug: "two-sum", completed: true }])
      );
      assert.equal(result, false);
    } finally {
      console.error = originalError;
    }
  });
});
