import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const TRAINING_CRAWLERS = [
  "Amazonbot",
  "anthropic-ai",
  "Applebot-Extended",
  "Bytespider",
  "CCBot",
  "ClaudeBot",
  "cohere-ai",
  "GPTBot",
  "meta-externalagent",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Search engines, AI search and AI assistants (OAI-SearchBot, ChatGPT-User, Claude-User, ...).
      { userAgent: "*", allow: "/", disallow: ["/data/", "/api/"] },
      { userAgent: TRAINING_CRAWLERS, disallow: "/" },
    ],
    sitemap: "https://codejeet.com/sitemap.xml",
    host: "codejeet.com",
  };
}
