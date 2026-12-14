import type { Pool } from "pg";
import {
  AD_DAYS,
  packagePlacements,
  type AdOrderInput,
  type AdPackageId,
  type AdPlacement,
  type LiveSponsors,
} from "@/lib/advertising";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS ad_orders (
  id TEXT PRIMARY KEY,
  package_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  advertiser TEXT NOT NULL,
  headline TEXT NOT NULL,
  description TEXT NOT NULL,
  href TEXT NOT NULL,
  email TEXT NOT NULL,
  checkout_session_id TEXT,
  payment_id TEXT UNIQUE,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ad_slots (
  order_id TEXT NOT NULL REFERENCES ad_orders(id),
  placement TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (order_id, placement)
);
CREATE INDEX IF NOT EXISTS ad_slots_placement_ends_at ON ad_slots (placement, ends_at);
`;

// Any constant works; it only serialises slot scheduling across requests.
const SCHEDULE_LOCK = 4_242_001;

const ready = new WeakMap<Pool, Promise<unknown>>();

async function withSchema(pool: Pool) {
  if (!ready.has(pool)) {
    ready.set(
      pool,
      pool.query(SCHEMA).catch((error) => {
        ready.delete(pool);
        throw error;
      })
    );
  }
  await ready.get(pool);
  return pool;
}

export type AdOrder = {
  id: string;
  packageId: AdPackageId;
  productId: string;
  checkoutSessionId: string | null;
  paidAt: Date | null;
  slots: {
    placement: AdPlacement;
    state: "scheduled" | "live" | "ended";
    startsAt: Date;
    endsAt: Date;
  }[];
};

export async function createAdOrder(
  pool: Pool,
  id: string,
  order: AdOrderInput,
  productId: string
) {
  await (
    await withSchema(pool)
  ).query(
    `INSERT INTO ad_orders (id, package_id, product_id, advertiser, headline, description, href, email)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      order.packageId,
      productId,
      order.advertiser,
      order.headline,
      order.description,
      order.href,
      order.email,
    ]
  );
}

export async function saveCheckoutSession(pool: Pool, id: string, sessionId: string) {
  await (
    await withSchema(pool)
  ).query("UPDATE ad_orders SET checkout_session_id = $2 WHERE id = $1", [id, sessionId]);
}

export async function getAdOrder(pool: Pool, id: string): Promise<AdOrder | null> {
  const db = await withSchema(pool);
  const { rows } = await db.query(
    "SELECT id, package_id, product_id, checkout_session_id, paid_at FROM ad_orders WHERE id = $1",
    [id]
  );
  if (!rows[0]) return null;
  const slots = await db.query(
    `SELECT placement, starts_at, ends_at,
       CASE WHEN ends_at <= now() THEN 'ended' WHEN starts_at <= now() THEN 'live' ELSE 'scheduled' END AS state
     FROM ad_slots WHERE order_id = $1 ORDER BY placement`,
    [id]
  );
  return {
    id: rows[0].id,
    packageId: rows[0].package_id,
    productId: rows[0].product_id,
    checkoutSessionId: rows[0].checkout_session_id,
    paidAt: rows[0].paid_at,
    slots: slots.rows.map((row) => ({
      placement: row.placement,
      state: row.state,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
    })),
  };
}

// Books each placement for AD_DAYS, starting now or when the last booking for
// that placement ends. Safe to call repeatedly: only the first call books.
export async function markAdOrderPaid(pool: Pool, id: string, paymentId: string) {
  const client = await (await withSchema(pool)).connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1)", [SCHEDULE_LOCK]);
    const { rows } = await client.query(
      "UPDATE ad_orders SET payment_id = $2, paid_at = now() WHERE id = $1 AND paid_at IS NULL RETURNING package_id",
      [id, paymentId]
    );
    for (const placement of rows[0] ? packagePlacements(rows[0].package_id) : []) {
      await client.query(
        `INSERT INTO ad_slots (order_id, placement, starts_at, ends_at)
         SELECT $1, $2::text, start, start + make_interval(days => $3)
         FROM (SELECT GREATEST(now(), COALESCE(MAX(ends_at), now())) AS start
               FROM ad_slots WHERE placement = $2::text) AS next`,
        [id, placement, AD_DAYS]
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function listLiveSponsors(pool: Pool): Promise<LiveSponsors> {
  const { rows } = await (
    await withSchema(pool)
  ).query(
    `SELECT DISTINCT ON (s.placement) s.placement, o.advertiser, o.headline, o.description, o.href
     FROM ad_slots s JOIN ad_orders o ON o.id = s.order_id
     WHERE s.starts_at <= now() AND s.ends_at > now()
     ORDER BY s.placement, s.starts_at`
  );
  return Object.fromEntries(
    rows.map((row) => [
      row.placement,
      {
        advertiser: row.advertiser,
        headline: row.headline,
        description: row.description,
        href: row.href,
      },
    ])
  );
}
