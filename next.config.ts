import type { NextConfig } from "next";

const STATIC_ASSET_CACHE_CONTROL =
  "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingExcludes: {
    "/*": [
      "./public/data/**",
      "./data/**",
      "./content/**",
      "./.liquidslr/**",
      "./scraper/**",
      "./eval/**",
      "./docs/**",
    ],
  },
  expireTime: 7200,
  images: {
    minimumCacheTTL: 2592000,
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" }],
  },
  productionBrowserSourceMaps: false,
  poweredByHeader: false,
  async redirects() {
    // AI assistants still link the removed Learn section.
    return [{ source: "/learn/:path*", destination: "/dashboard", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/data/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600",
          },
        ],
      },
      {
        source: "/system-design/:path*",
        headers: [{ key: "Cache-Control", value: STATIC_ASSET_CACHE_CONTROL }],
      },
      {
        source:
          "/:asset(og-image\\.png|favicon\\.ico|icon\\.svg|icon\\.png|apple-icon\\.png|apple-touch-icon\\.png|logo\\.png)",
        headers: [{ key: "Cache-Control", value: STATIC_ASSET_CACHE_CONTROL }],
      },
    ];
  },
};

export default nextConfig;
