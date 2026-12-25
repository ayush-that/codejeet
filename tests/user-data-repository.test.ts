import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getNote,
  listNotes,
  listProgress,
  setNote,
  setNoteBatch,
  setProgress,
  setProgressBatch,
  type UserDataQueryClient,
} from "../lib/user-data-repository";

interface RecordedQuery {
  text: string;
  values: readonly unknown[];
}

class RecordingClient implements UserDataQueryClient {
  readonly queries: RecordedQuery[] = [];

  constructor(private readonly rows: Record<string, unknown>[] = []) {}

  async query<Row extends Record<string, unknown>>(text: string, values: readonly unknown[] = []) {
    this.queries.push({ text, values });
    return { rows: this.rows as Row[] };
  }
}

describe("user data repository", () => {
  it("returns progress keyed by slug", async () => {
    const client = new RecordingClient([
      { slug: "two-sum", solved_at: "2026-06-01T10:00:00.000Z" },
      { slug: "three-sum", solved_at: "2026-06-02T10:00:00.000Z" },
    ]);

    assert.deepEqual(await listProgress(client, "user_123"), {
      "two-sum": "2026-06-01T10:00:00.000Z",
      "three-sum": "2026-06-02T10:00:00.000Z",
    });
    assert.deepEqual(client.queries[0]?.values, ["user_123"]);
  });

  it("preserves the first solve timestamp", async () => {
    const client = new RecordingClient();

    await setProgress(client, "user_123", "two-sum", true, "2026-06-01T10:00:00.000Z");

    assert.match(client.queries[0]?.text ?? "", /ON CONFLICT\s*\(user_id, slug\)\s*DO NOTHING/i);
    assert.deepEqual(client.queries[0]?.values, [
      "user_123",
      "two-sum",
      "2026-06-01T10:00:00.000Z",
    ]);
  });

  it("deletes progress only for the authenticated user and slug", async () => {
    const client = new RecordingClient();

    await setProgress(client, "user_123", "two-sum", false, "unused");

    assert.match(client.queries[0]?.text ?? "", /^DELETE FROM progress/i);
    assert.deepEqual(client.queries[0]?.values, ["user_123", "two-sum"]);
  });

  it("writes mixed progress batches in one atomic statement", async () => {
    const client = new RecordingClient();

    await setProgressBatch(
      client,
      "user_123",
      [
        { slug: "two-sum", completed: true },
        { slug: "three-sum", completed: false },
        { slug: "four-sum", completed: true },
      ],
      "2026-06-01T10:00:00.000Z"
    );

    assert.equal(client.queries.length, 1);
    const text = client.queries[0]?.text.replace(/\s+/g, " ") ?? "";
    assert.match(text, /^WITH input AS/i);
    assert.match(text, /unnest\(\$2::text\[\], \$3::boolean\[\]\)/i);
    assert.match(text, /DELETE FROM progress/i);
    assert.match(text, /INSERT INTO progress/i);
    assert.match(text, /ON CONFLICT \(user_id, slug\) DO NOTHING/i);
    assert.deepEqual(client.queries[0]?.values, [
      "user_123",
      ["two-sum", "three-sum", "four-sum"],
      [true, false, true],
      "2026-06-01T10:00:00.000Z",
    ]);
  });

  it("skips empty progress batches", async () => {
    const client = new RecordingClient();

    await setProgressBatch(client, "user_123", [], "2026-06-01T10:00:00.000Z");

    assert.deepEqual(client.queries, []);
  });

  it("returns note text and update timestamps keyed by slug", async () => {
    const client = new RecordingClient([
      {
        slug: "two-sum",
        note: "Use a map",
        updated_at: "2026-06-03T10:00:00.000Z",
      },
    ]);

    assert.deepEqual(await listNotes(client, "user_123"), {
      notes: { "two-sum": "Use a map" },
      updatedAt: { "two-sum": "2026-06-03T10:00:00.000Z" },
    });
    assert.deepEqual(client.queries[0]?.values, ["user_123"]);
  });

  it("reads one note by user and slug, skipping empty notes", async () => {
    const client = new RecordingClient([
      {
        slug: "two-sum",
        note: "Use a map",
        updated_at: "2026-06-03T10:00:00.000Z",
      },
      { slug: "two-sum", note: "   ", updated_at: "2026-06-03T11:00:00.000Z" },
    ]);

    assert.deepEqual(await getNote(client, "user_123", "two-sum"), {
      notes: { "two-sum": "Use a map" },
      updatedAt: { "two-sum": "2026-06-03T10:00:00.000Z" },
    });
    assert.match(
      client.queries[0]?.text ?? "",
      /SELECT slug, note, updated_at FROM notes WHERE user_id = \$1 AND slug = \$2/i
    );
    assert.deepEqual(client.queries[0]?.values, ["user_123", "two-sum"]);
  });

  it("upserts a note and its timestamp", async () => {
    const client = new RecordingClient();

    await setNote(client, "user_123", "two-sum", "Use a map", "2026-06-03T10:00:00.000Z");

    assert.match(client.queries[0]?.text ?? "", /ON CONFLICT\s*\(user_id, slug\)\s*DO UPDATE/i);
    assert.deepEqual(client.queries[0]?.values, [
      "user_123",
      "two-sum",
      "Use a map",
      "2026-06-03T10:00:00.000Z",
    ]);
  });

  it("writes mixed note batches in one statement", async () => {
    const client = new RecordingClient();

    await setNoteBatch(
      client,
      "user_123",
      [
        { slug: "two-sum", note: "Use a map" },
        { slug: "three-sum", note: "" },
      ],
      "2026-06-03T10:00:00.000Z"
    );

    assert.equal(client.queries.length, 1);
    const text = client.queries[0]?.text.replace(/\s+/g, " ") ?? "";
    assert.match(text, /^WITH input AS/i);
    assert.match(text, /unnest\(\$2::text\[\], \$3::text\[\]\)/i);
    assert.match(text, /DELETE FROM notes/i);
    assert.match(text, /INSERT INTO notes/i);
    assert.match(
      text,
      /ON CONFLICT \(user_id, slug\) DO UPDATE SET note = EXCLUDED\.note, updated_at = EXCLUDED\.updated_at/i
    );
    assert.deepEqual(client.queries[0]?.values, [
      "user_123",
      ["two-sum", "three-sum"],
      ["Use a map", ""],
      "2026-06-03T10:00:00.000Z",
    ]);
  });

  it("skips empty note batches", async () => {
    const client = new RecordingClient();

    await setNoteBatch(client, "user_123", [], "unused");

    assert.deepEqual(client.queries, []);
  });

  it("deletes an empty note only for the authenticated user and slug", async () => {
    const client = new RecordingClient();

    await setNote(client, "user_123", "two-sum", "", "unused");

    assert.match(client.queries[0]?.text ?? "", /^DELETE FROM notes/i);
    assert.deepEqual(client.queries[0]?.values, ["user_123", "two-sum"]);
  });
});
