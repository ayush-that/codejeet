export const TRUST_PAGES_LAST_MODIFIED = new Date("2026-08-27");

export const STATIC_TRUST_PAGES = [
  { path: "/about", priority: 0.6, changeFrequency: "monthly" as const },
  { path: "/contact", priority: 0.6, changeFrequency: "monthly" as const },
  { path: "/privacy", priority: 0.6, changeFrequency: "monthly" as const },
  { path: "/developers", priority: 0.7, changeFrequency: "monthly" as const },
  { path: "/advertise", priority: 0.4, changeFrequency: "monthly" as const },
];
