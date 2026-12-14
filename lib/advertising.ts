export type AdPlacement = "question-row" | "top-bar" | "corner-card";

export type SponsorCampaign = {
  advertiser: string;
  headline: string;
  description: string;
  href: string;
  logoPath?: string;
  startsAt: string;
  endsAt: string;
};

// To run a campaign, add its copy, destination, and UTC dates below. Put an
// optional logo in public/sponsors and set logoPath to its /sponsors/... path.
// Example: "top-bar": { advertiser: "Acme", headline: "Build with Acme",
// description: "A short, useful line.", href: "https://example.com",
// logoPath: "/sponsors/acme.svg", startsAt: "2026-10-07T00:00:00Z",
// endsAt: "2026-11-06T00:00:00Z" }
// Remove a campaign to return its slot to the CodeJeet house ad.
const CHADROUTER: SponsorCampaign = {
  advertiser: "ChadRouter",
  headline: "Uncensored LLMs through one OpenAI-compatible API.",
  description:
    "GLM, DeepSeek, Kimi and MiniMax. Pay per token with prepaid credit, no subscription.",
  href: "https://chadrouter.com/?utm_source=codejeet",
  logoPath: "/sponsors/chadrouter.svg",
  startsAt: "2026-12-14T00:00:00Z",
  endsAt: "2027-12-14T00:00:00Z",
};

const ACTIVE_SPONSORS: Partial<Record<AdPlacement, SponsorCampaign>> = {
  "question-row": CHADROUTER,
  "top-bar": CHADROUTER,
  "corner-card": CHADROUTER,
};

// A campaign is live from startsAt (inclusive) to endsAt (exclusive). An
// unparseable date never goes live, so a typo cannot publish an ad indefinitely.
export function isCampaignActive(campaign: SponsorCampaign | undefined, now = new Date()) {
  if (!campaign) return null;

  const startsAt = Date.parse(campaign.startsAt);
  const endsAt = Date.parse(campaign.endsAt);
  if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt)) return null;
  return now.getTime() >= startsAt && now.getTime() < endsAt ? campaign : null;
}

export function getActiveSponsor(placement: AdPlacement, now = new Date()) {
  return isCampaignActive(ACTIVE_SPONSORS[placement], now);
}

export const AD_PACKAGES = [
  {
    placement: "question-row" as const,
    name: "DSA question row",
    price: "$15",
    checkoutUrl: "https://buy.polar.sh/polar_cl_sWdYbUNyH56HHRrh6lMl9i49HVasua6UOHBiM0bheui",
    description: "One labelled sponsor row in the interview question table.",
  },
  {
    placement: "top-bar" as const,
    name: "Top bar",
    price: "$25",
    checkoutUrl: "https://buy.polar.sh/polar_cl_cFr5ki0BWOGU3Wz7LGgrwygCxmtrABjjydD2y0nBM3M",
    description: "A compact sponsor message above the site navigation.",
  },
  {
    placement: "corner-card" as const,
    name: "Corner card",
    price: "$25",
    checkoutUrl: "https://buy.polar.sh/polar_cl_fUuhqKDkROMxIiNQLwAOWbq0GAKsetqCVR5Yr2oFywa",
    description: "A dismissible lower-right card on tablet and desktop.",
  },
  {
    placement: "bundle" as const,
    name: "All placements",
    price: "$49",
    checkoutUrl: "https://buy.polar.sh/polar_cl_B8BHkUOYXAXIpcfzVbwcmmKihSlzzVzE6bohQ29AwIV",
    description: "All three placements, with one advertiser per slot.",
  },
];
