import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  companiesStatusCopy,
  createCompaniesStore,
  sortCompanySummaries,
  type CompanySummary,
} from "../lib/companies-store";

const sampleCompanies: CompanySummary[] = [
  {
    slug: "meta",
    displayName: "Meta",
    questionCount: 400,
    difficultyDist: { easy: 100, medium: 200, hard: 100 },
  },
  {
    slug: "google",
    displayName: "Google",
    questionCount: 1200,
    difficultyDist: { easy: 200, medium: 700, hard: 300 },
  },
];

describe("sortCompanySummaries", () => {
  it("sorts descending by questionCount and drops extra fields", () => {
    const sorted = sortCompanySummaries(
      sampleCompanies.map((c) => ({ ...c, extra: "unused" }) as CompanySummary)
    );
    assert.deepEqual(
      sorted.map((c) => c.slug),
      ["google", "meta"]
    );
    assert.equal("extra" in sorted[0], false);
  });
});

describe("createCompaniesStore", () => {
  it("reports a load failure and loads companies on retry", async () => {
    let attempts = 0;
    const store = createCompaniesStore(async () => {
      attempts++;
      if (attempts === 1) throw new Error("network");
      return sampleCompanies;
    });

    const unsub = store.subscribe(() => {});
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(store.getSnapshot().loading, false);
    assert.equal(store.getSnapshot().error, "Couldn't load companies.");

    store.retry();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(store.getSnapshot().loading, false);
    assert.equal(store.getSnapshot().error, null);
    assert.equal(store.getSnapshot().companies.length, 2);
    unsub();
  });

  it("drops a stale load that finishes after a newer retry starts", async () => {
    let resolveFirst: (v: CompanySummary[]) => void = () => {};
    let call = 0;
    const store = createCompaniesStore(() => {
      call++;
      if (call === 1) {
        return new Promise((resolve) => {
          resolveFirst = resolve;
        });
      }
      return Promise.resolve([sampleCompanies[1]]);
    });

    const unsub = store.subscribe(() => {});
    store.retry();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(
      store.getSnapshot().companies.map((c) => c.slug),
      ["google"]
    );

    resolveFirst(sampleCompanies);
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(
      store.getSnapshot().companies.map((c) => c.slug),
      ["google"]
    );
    unsub();
  });

  it("returns empty copy when loaded with zero visible matches", () => {
    assert.equal(
      companiesStatusCopy({ companies: [], loading: false, error: null }, 0),
      "No companies found."
    );
    assert.equal(
      companiesStatusCopy({ companies: sampleCompanies, loading: false, error: null }, 2),
      null
    );
  });
});
