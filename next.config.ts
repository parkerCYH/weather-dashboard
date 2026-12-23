import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typedRoutes: true,
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
