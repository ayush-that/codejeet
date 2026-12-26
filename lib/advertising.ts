export const AD_PLACEMENTS = ["question-row", "top-bar", "corner-card", "content-card"] as const;
export type AdPlacement = (typeof AD_PLACEMENTS)[number];
export type AdPackageId = AdPlacement | "bundle";

export type Sponsor = {
  advertiser: string;
  headline: string;
  description: string;
  href: string;
  logoPath?: string;
};

export type LiveSponsors = Partial<Record<AdPlacement, Sponsor>>;

export const AD_DAYS = 30;

// Shown in every slot that has no paid campaign running.
export const FALLBACK_SPONSOR: Sponsor = {
  advertiser: "ChadRouter",
  headline: "Uncensored LLMs through one OpenAI-compatible API.",
  description:
    "GLM, DeepSeek, Kimi and MiniMax. Pay per token with prepaid credit, no subscription.",
  href: "https://chadrouter.com/?utm_source=codejeet",
  logoPath: "/sponsors/chadrouter.svg",
};

export const AD_PACKAGES: {
  id: AdPackageId;
  name: string;
  price: string;
  description: string;
}[] = [
  {
    id: "question-row",
    name: "DSA question row",
    price: "$15",
    description: "One labelled sponsor row in the interview question table.",
  },
  {
    id: "content-card",
    name: "Blog and system design",
    price: "$25",
    description:
      "Sponsor cards on the blog index, every blog post, and every system design lesson.",
  },
  {
    id: "top-bar",
    name: "Top bar",
    price: "$25",
    description: "A compact sponsor message above the site navigation.",
  },
  {
    id: "corner-card",
    name: "Corner card",
    price: "$25",
    description: "A dismissible lower-right card on tablet and desktop.",
  },
  {
    id: "bundle",
    name: "All placements",
    price: "$59",
    description: "All four placements, 30 days each.",
  },
];

export function packagePlacements(id: AdPackageId): AdPlacement[] {
  return id === "bundle" ? [...AD_PLACEMENTS] : [id];
}

export type AdOrderInput = Sponsor & { packageId: AdPackageId; email: string };

const LIMITS = { advertiser: 40, headline: 80, description: 140, href: 300, email: 254 };

function text(value: unknown, max: number) {
  if (typeof value !== "string") return null;
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > 0 && clean.length <= max ? clean : null;
}

// Paid ads go live without review, so every field is bounded plain text and the
// destination must be a public https URL.
export function parseAdOrder(body: unknown): AdOrderInput | string {
  if (!body || typeof body !== "object") return "Invalid request";
  const input = body as Record<string, unknown>;

  const packageId = AD_PACKAGES.find((item) => item.id === input.packageId)?.id;
  if (!packageId) return "Choose a placement";
  const advertiser = text(input.advertiser, LIMITS.advertiser);
  if (!advertiser) return `Brand name must be 1-${LIMITS.advertiser} characters`;
  const headline = text(input.headline, LIMITS.headline);
  if (!headline) return `Headline must be 1-${LIMITS.headline} characters`;
  const description = text(input.description, LIMITS.description);
  if (!description) return `Description must be 1-${LIMITS.description} characters`;
  const email = text(input.email, LIMITS.email);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email";

  const rawHref = text(input.href, LIMITS.href);
  let href: URL;
  try {
    href = new URL(rawHref ?? "");
  } catch {
    return "Enter a valid https:// link";
  }
  if (
    href.protocol !== "https:" ||
    href.username ||
    href.password ||
    !href.hostname.includes(".")
  ) {
    return "Enter a valid https:// link";
  }

  return { packageId, advertiser, headline, description, href: href.toString(), email };
}
