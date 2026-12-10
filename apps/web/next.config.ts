import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Ảnh tuần tra gửi dạng data URL qua server action / route handler
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default nextConfig;
