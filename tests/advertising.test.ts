import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isCampaignActive, type SponsorCampaign } from "../lib/advertising";

const campaign: SponsorCampaign = {
  advertiser: "Acme",
  headline: "Build with Acme",
  description: "A short, useful line.",
  href: "https://example.com",
  logoPath: "/sponsors/acme.svg",
  startsAt: "2026-10-07T00:00:00Z",
  endsAt: "2026-11-06T00:00:00Z",
};

const at = (iso: string) => new Date(iso);

describe("isCampaignActive", () => {
  it("is live inside its window", () => {
    assert.equal(isCampaignActive(campaign, at("2026-10-20T12:00:00Z")), campaign);
  });

  it("is live from startsAt", () => {
    assert.equal(isCampaignActive(campaign, at("2026-10-07T00:00:00Z")), campaign);
  });

  it("is not live before startsAt", () => {
    assert.equal(isCampaignActive(campaign, at("2026-10-06T23:59:59Z")), null);
  });

  it("is not live at or after endsAt", () => {
    assert.equal(isCampaignActive(campaign, at("2026-11-06T00:00:00Z")), null);
    assert.equal(isCampaignActive(campaign, at("2026-12-01T00:00:00Z")), null);
  });

  it("never goes live when a date cannot be parsed", () => {
    const now = at("2026-10-20T12:00:00Z");
    assert.equal(isCampaignActive({ ...campaign, startsAt: "soon" }, now), null);
    assert.equal(isCampaignActive({ ...campaign, endsAt: "soon" }, now), null);
    assert.equal(isCampaignActive({ ...campaign, startsAt: "" }, now), null);
  });

  it("returns null when the placement has no campaign", () => {
    assert.equal(isCampaignActive(undefined, at("2026-10-20T12:00:00Z")), null);
  });
});
