import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Team badges come from ESPN's CDN.
    remotePatterns: [{ protocol: "https", hostname: "a.espncdn.com" }],
  },
};

export default nextConfig;
