import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const USER_AGENTS = [
  "*",
  "GPTBot",
  "ChatGPT-User",
  "Google-Extended",
  "Applebot-Extended",
  "PerplexityBot",
  "ClaudeBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    // A named group replaces "*" for that bot, so each one needs the full disallow list.
    rules: USER_AGENTS.map((userAgent) => ({
      userAgent,
      allow: "/",
      disallow: ["/data/", "/api/"],
    })),
    sitemap: "https://codejeet.com/sitemap.xml",
    host: "codejeet.com",
  };
}
