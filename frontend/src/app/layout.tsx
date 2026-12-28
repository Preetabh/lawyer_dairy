import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { Inter, Noto_Sans_Devanagari } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { TopProgressBar } from '@/components/TopProgressBar';
import { Toaster } from '@/components/Toaster';
import { PwaRegister } from '@/components/PwaManager';

// English typography: Inter (weights 400 and 600 only)
const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-inter',
  display: 'swap'
});

// Hindi typography: Noto Sans Devanagari (weights 400 and 600 only)
const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '600'],
  variable: '--font-noto-sans-devanagari',
  display: 'swap'
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#1B2A4A'
};

export const metadata: Metadata = {
  title: 'CourtRegister — Advocate Diary & Handbook',
  description:
    'Cause list day board, case register, hearing history, missed dates, Excel/CSV import, fee ledger, documents, and IPC to BNS handbook for Indian advocates.',
  applicationName: 'CourtRegister',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'CourtRegister'
  },
  formatDetection: {
    telephone: false
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-font-size="sm"
      suppressHydrationWarning
      className={`${inter.variable} ${notoSansDevanagari.variable}`}
    >
      <body className="font-sans">
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        <Toaster />
        <PwaRegister />
        <LanguageProvider>
          <AuthProvider>{children}</AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
