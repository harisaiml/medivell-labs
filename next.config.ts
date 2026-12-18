import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    cpus: 1,
    serverActions: { bodySizeLimit: "21mb" },
  },
};

export default nextConfig;
