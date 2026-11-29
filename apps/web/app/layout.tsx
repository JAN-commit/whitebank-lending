import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'WhiteBank Personal Loans',
  description: 'Customer site placeholder (borrower self-service is deferred)',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
