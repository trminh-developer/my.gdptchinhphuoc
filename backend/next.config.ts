import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.NEXT_OUTPUT_STANDALONE === "true" ? "standalone" : undefined,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "X-Content-Type-Options", "value": "nosniff" },
          { key: "X-Frame-Options", "value": "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
