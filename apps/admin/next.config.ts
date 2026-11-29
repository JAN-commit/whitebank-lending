import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Hide the Next.js dev badge (bottom or top corner): it overlapped the sign-in bar's "Back to home" button.
  devIndicators: false,
  transpilePackages: ['@whitebank/ui'],
  // Self-contained server for the container image (apps/<app>/Dockerfile). The tracing root is the monorepo root so
  // workspace packages are included. `next dev` ignores both settings.
  output: 'standalone',
  outputFileTracingRoot: path.join(process.cwd(), '../..'),
};

export default nextConfig;
