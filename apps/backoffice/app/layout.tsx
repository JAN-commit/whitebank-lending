import type { Metadata } from 'next';
import { SessionProvider } from '@whitebank/ui/session';
import { Toaster } from '@whitebank/ui/ui';
import './globals.css';

export const metadata: Metadata = {
  title: 'WhiteBank Lending',
  description: 'Personal loan origination MVP (simulated services, synthetic data)',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" />
      </head>
      <body>
        <SessionProvider>{children}</SessionProvider>
        <Toaster />
      </body>
    </html>
  );
}
