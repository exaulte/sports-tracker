import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Team badges come from TheSportsDB's CDN.
    remotePatterns: [{ protocol: "https", hostname: "www.thesportsdb.com" }],
  },
};

export default nextConfig;
