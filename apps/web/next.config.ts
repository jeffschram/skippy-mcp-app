import type { NextConfig } from "next";
import { join } from "node:path";

const nextConfig: NextConfig = {
  transpilePackages: ["@skippy/core", "@skippy/mcp"],
  turbopack: {
    root: join(__dirname, "../.."),
  },
};

export default nextConfig;
