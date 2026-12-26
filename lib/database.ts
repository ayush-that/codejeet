import { Pool } from "pg";

export const DATABASE_POOL_CONFIG = {
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  statement_timeout: 10_000,
  query_timeout: 10_000,
  keepAlive: true,
} as const;

let pool: Pool | undefined;

export function getDatabasePool(): Pool {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required for user data access");
  }

  pool = new Pool({ connectionString, ...DATABASE_POOL_CONFIG });
  pool.on("error", (error) => {
    console.error("Unexpected database pool error", error);
  });
  return pool;
}
