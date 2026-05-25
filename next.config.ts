import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "http://192.168.1.104:3000",
    "192.168.1.104",
    "http://192.168.1.*:3000",
  ],
};

export default nextConfig;
