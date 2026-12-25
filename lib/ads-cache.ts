import type { LiveSponsors } from "@/lib/advertising";

const TTL_MS = 30_000;
// During a database outage, last known ads are served for at most this long.
const STALE_MS = 10 * 60_000;

export function createAdsCache(
  load: () => Promise<LiveSponsors>,
  nowFn: () => number = Date.now,
  onError = (error: unknown) => console.error("Could not load paid ads", error),
  loadTimeoutMs = 5_000
) {
  let checkedAt = 0;
  let cached: { at: number; sponsors: LiveSponsors } | undefined;
  let inFlight: Promise<void> | undefined;

  const hasUsableCache = (now: number) => Boolean(cached && now - cached.at < STALE_MS);

  async function refresh() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      // A query that never settles must not block later refreshes. The race drops its late result.
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Timed out loading paid ads")), loadTimeoutMs);
        timer.unref?.();
      });
      const sponsors = await Promise.race([load(), timeout]);
      cached = { at: nowFn(), sponsors };
    } catch (error) {
      onError(error);
    } finally {
      clearTimeout(timer);
    }
  }

  return async function getSponsors(): Promise<LiveSponsors> {
    const now = nowFn();
    if (!inFlight && now - checkedAt > TTL_MS) {
      checkedAt = now;
      // .finally() always runs after this assignment, even if load() throws synchronously.
      inFlight = refresh().finally(() => {
        inFlight = undefined;
      });
    }
    // Only wait when there is nothing to serve; stale hits never wait on the database.
    if (inFlight && !hasUsableCache(nowFn())) await inFlight;
    return hasUsableCache(nowFn()) ? cached!.sponsors : {};
  };
}
