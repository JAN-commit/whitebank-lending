import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Hide the Next.js dev badge (bottom or top corner): it overlapped the sign-in bar's "Back to home" button.
  devIndicators: false,
  transpilePackages: ['@whitebank/ui'],
};

export default nextConfig;
