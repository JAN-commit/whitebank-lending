import type { Metadata } from 'next';
import { ServerGate } from '@whitebank/ui/server-gate';
import { SessionProvider } from '@whitebank/ui/session';
import { THEME_HEAD_SCRIPT } from '@whitebank/ui/theme';
import { ResultHost, Toaster } from '@whitebank/ui/ui';
import './globals.css';

export const metadata: Metadata = {
  title: 'WhiteBank Lending',
  description: 'Personal loan origination MVP (simulated services, synthetic data)',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Sets the stored theme before the first paint, so a reload never flashes the other theme (D5). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_HEAD_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" />
      </head>
      <body>
        {/* Screens wait for the API to answer before they mount; the landing at / is let through (spec staff-screen-feedback). */}
        <SessionProvider><ServerGate>{children}</ServerGate></SessionProvider>
        <Toaster />
        <ResultHost />
      </body>
    </html>
  );
}
