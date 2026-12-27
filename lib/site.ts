/** Canonical CodeJeet identity used by metadata, JSON-LD, and agent files. */

export const SITE_URL = "https://codejeet.com";
export const SITE_NAME = "CodeJeet";
export const SITE_LANG = "en";
export const OG_TYPE = "website";
export const OG_IMAGE_PATH = "/og-image.png";
const OG_IMAGE_WIDTH = 1200;
const OG_IMAGE_HEIGHT = 630;
const OG_IMAGE_ALT = "CodeJeet — company-wise LeetCode interview questions";

export const SITE_DESCRIPTION =
  "Browse 15,000+ company-wise LeetCode interview questions from 700+ companies. " +
  "Filter by company, topic, and difficulty. Prep smarter for your next interview.";

/*
 * Next replaces the whole `openGraph` object per route segment, so every page that
 * sets one must spread these back in. Routes with an `opengraph-image` file use
 * OG_SITE only, because an explicit `images` key would override the file.
 */
export const OG_SITE = { siteName: SITE_NAME, locale: "en_US" };
export const OG_DEFAULTS = {
  ...OG_SITE,
  images: [
    { url: OG_IMAGE_PATH, width: OG_IMAGE_WIDTH, height: OG_IMAGE_HEIGHT, alt: OG_IMAGE_ALT },
  ],
};

/** Drops the "| CodeJeet" suffix when it would repeat the brand or pass 60 characters. */
export function pageTitle(title: string) {
  const tooLong = title.length + SITE_NAME.length + 3 > 60;
  return tooLong || title.includes(SITE_NAME) ? { absolute: title } : title;
}

export const CONTACT_EMAIL = "ayush1337@hotmail.com";
export const CONTACT_GITHUB = "https://github.com/ayush-that/codejeet";
export const CONTACT_GITHUB_ISSUES = "https://github.com/ayush-that/codejeet/issues";
export const CONTACT_X = "https://x.com/shydev69";
const CONTACT_TWITTER = "https://twitter.com/shydev69";

export const SAME_AS = [CONTACT_X, CONTACT_TWITTER, CONTACT_GITHUB] as const;
