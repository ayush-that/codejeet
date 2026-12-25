import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fetchUserProgress,
  syncSignedInProgress,
  updateQuestionProgressBatch,
} from "../utils/progressUtils";

async function withFetch<T>(fetchImpl: typeof fetch, run: () => Promise<T>): Promise<T> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchImpl;
  try {
    return await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function withQuietErrors<T>(run: () => Promise<T>): Promise<T> {
  const originalError = console.error;
  console.error = () => {};
  try {
    return await run();
  } finally {
    console.error = originalError;
  }
}

describe("progress utils", () => {
  it("returns null for failed progress requests and an empty map for an empty account", async () => {
    for (const status of [500, 504]) {
      const result = await withQuietErrors(() =>
        withFetch(async () => new Response(null, { status }), fetchUserProgress)
      );
      assert.equal(result, null);
    }

    const emptyAccount = await withFetch(
      async () => Response.json({ progress: {} }),
      fetchUserProgress
    );
    assert.deepEqual(emptyAccount, {});

    const networkError = await withQuietErrors(() =>
      withFetch(async () => {
        throw new Error("socket hang up");
      }, fetchUserProgress)
    );
    assert.equal(networkError, null);
  });

  it("skips writes when all local solves are already synced", async () => {
    const calls: { input: unknown; init?: RequestInit }[] = [];
    let merged = false;

    await withFetch(
      async (input, init) => {
        calls.push({ input, init });
        return init?.method === "POST"
          ? Response.json({ ok: true })
          : Response.json({ progress: { "two-sum": "2026-01-01" } });
      },
      async () => {
        const result = await syncSignedInProgress(() => ({ "two-sum": true }));
        merged = result.merged;
      }
    );

    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.init?.method, undefined);
    assert.equal(merged, true);
  });

  it("posts only locally completed slugs missing from the remote map", async () => {
    const calls: { input: unknown; init?: RequestInit }[] = [];
    let merged = false;

    await withFetch(
      async (input, init) => {
        calls.push({ input, init });
        return init?.method === "POST"
          ? Response.json({ ok: true })
          : Response.json({ progress: { "two-sum": "2026-01-01" } });
      },
      async () => {
        const result = await syncSignedInProgress(() => ({
          "two-sum": true,
          "three-sum": true,
          "four-sum": false,
        }));
        merged = result.merged;
      }
    );

    assert.equal(calls.length, 2);
    assert.equal(calls[0]?.init?.method, undefined);
    assert.equal(calls[1]?.init?.method, "POST");
    assert.deepEqual(JSON.parse(String(calls[1]?.init?.body)), {
      entries: [{ slug: "three-sum", completed: true }],
    });
    assert.equal(merged, true);
  });

  it("does not post or mark sync complete when the progress GET fails", async () => {
    const calls: { input: unknown; init?: RequestInit }[] = [];
    let merged = false;

    await withQuietErrors(() =>
      withFetch(
        async (input, init) => {
          calls.push({ input, init });
          return new Response(null, { status: 504 });
        },
        async () => {
          const result = await syncSignedInProgress(() => ({ "two-sum": true }));
          merged = result.merged;
        }
      )
    );

    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.init?.method, undefined);
    assert.equal(merged, false);
  });

  it("uses the latest local state when a problem is unchecked during the GET", async () => {
    const calls: { input: unknown; init?: RequestInit }[] = [];
    let local = { "two-sum": true };
    let resolveGet: ((response: Response) => void) | undefined;
    const pendingGet = new Promise<Response>((resolve) => {
      resolveGet = resolve;
    });

    await withFetch(
      async (input, init) => {
        calls.push({ input, init });
        return init?.method === "POST" ? Response.json({ ok: true }) : pendingGet;
      },
      async () => {
        const syncing = syncSignedInProgress(() => local);
        local = { "two-sum": false };
        resolveGet?.(Response.json({ progress: {} }));
        const result = await syncing;
        assert.deepEqual(result.remote, {});
        assert.equal(result.merged, true);
      }
    );

    assert.equal(calls.length, 1);
  });

  it("returns false when the batch connection drops", async () => {
    const result = await withQuietErrors(() =>
      withFetch(
        async () => {
          throw new Error("socket hang up");
        },
        () => updateQuestionProgressBatch([{ slug: "two-sum", completed: true }])
      )
    );
    assert.equal(result, false);
  });
});
