import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Pool } from "pg";
import { getDatabasePool } from "../lib/database";

const originalUrl = process.env.DATABASE_URL;
let pool: Pool | undefined;

after(async () => {
  if (originalUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = originalUrl;
  await pool?.end();
});

test("logs idle client errors instead of throwing", (t) => {
  process.env.DATABASE_URL = "postgres://user:password@127.0.0.1:5432/test";
  pool = getDatabasePool();
  assert.ok(pool.listenerCount("error") >= 1);

  const log = t.mock.method(console, "error", () => {});
  const error = new Error("idle client lost");
  assert.doesNotThrow(() => pool!.emit("error", error));
  assert.deepEqual(log.mock.calls[0]?.arguments, ["Unexpected database pool error", error]);
});
