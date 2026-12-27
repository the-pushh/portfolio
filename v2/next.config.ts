import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  basePath: "/v2",
  // This folder has its own lockfile, so keep Next from picking the repo root.
  outputFileTracingRoot: __dirname,
};

export default nextConfig;
