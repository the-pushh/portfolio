import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  async rewrites() {
    return [
      { source: "/v1", destination: "/v1/index.html" },
      { source: "/v2", destination: "/v2/index.html" },
      { source: "/v2.txt", destination: "/v2/index.txt" },
      { source: "/v2/:path*", destination: "/v2/:path*.html" },
    ];
  },
};

export default nextConfig;
