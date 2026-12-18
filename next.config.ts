import { NextConfig } from "next"

const config: NextConfig = {
  images: {
    minimumCacheTTL: 2592000,
    remotePatterns: [
      { protocol: "https", hostname: "media.ntedvs.com" },
      { protocol: "https", hostname: "*.convex.cloud" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/:path(images/.*|nav\\.svg|favicon\\.ico)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=86400",
          },
        ],
      },
    ]
  },
  allowedDevOrigins: ["10.0.0.154"],
}

export default config
