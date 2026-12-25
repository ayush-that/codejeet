import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createAdsCache } from "../lib/ads-cache";
import { FALLBACK_SPONSOR, type LiveSponsors } from "../lib/advertising";

const sponsorsNamed = (advertiser: string): LiveSponsors => ({
  "corner-card": { ...FALLBACK_SPONSOR, advertiser },
});

function setup() {
  let now = 1_000_000;
  const loads: PromiseWithResolvers<LiveSponsors>[] = [];
  const errors: unknown[] = [];
  const get = createAdsCache(
    () => {
      const load = Promise.withResolvers<LiveSponsors>();
      loads.push(load);
      return load.promise;
    },
    () => now,
    (error) => errors.push(error)
  );
  const getMany = () => Promise.all(Array.from({ length: 20 }, get));
  const advance = (ms: number) => (now += ms);
  return { get, getMany, advance, loads, errors };
}

describe("ads cache single flight", () => {
  it("shares one load across concurrent cold-start calls", async () => {
    const { getMany, loads } = setup();
    const calls = getMany();
    assert.equal(loads.length, 1);
    loads[0].resolve(sponsorsNamed("first"));
    assert.deepEqual(await calls, Array(20).fill(sponsorsNamed("first")));
  });

  it("serves stale sponsors without waiting for the refresh", async () => {
    const { get, getMany, advance, loads } = setup();
    const cold = get();
    loads[0].resolve(sponsorsNamed("first"));
    await cold;

    advance(30_001);
    assert.deepEqual(await getMany(), Array(20).fill(sponsorsNamed("first")));
    assert.equal(loads.length, 2);

    loads[1].resolve(sponsorsNamed("second"));
    await new Promise(setImmediate);
    assert.deepEqual(await get(), sponsorsNamed("second"));
    assert.equal(loads.length, 2);
  });

  it("resolves to nothing when the cold load fails, then retries after the TTL", async () => {
    const { get, getMany, advance, loads, errors } = setup();
    const calls = getMany();
    loads[0].reject(new Error("database down"));
    assert.deepEqual(await calls, Array(20).fill({}));
    assert.equal(errors.length, 1);

    advance(30_001);
    const retry = get();
    assert.equal(loads.length, 2);
    loads[1].resolve(sponsorsNamed("recovered"));
    assert.deepEqual(await retry, sponsorsNamed("recovered"));
  });
});
