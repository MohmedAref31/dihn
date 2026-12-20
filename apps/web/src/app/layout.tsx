import type { Metadata, Viewport } from 'next';
import { Aref_Ruqaa, Cairo } from 'next/font/google';
import { PwaRegister } from '../components/pwa-register';
import './globals.css';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-cairo',
  display: 'swap',
});

const arefRuqaa = Aref_Ruqaa({
  subsets: ['arabic', 'latin'],
  weight: ['400', '700'],
  variable: '--font-ruqaa',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ذِهن — مساعدك التنفيذي الخارجي',
  description:
    'عقل ثانٍ هادئ لإدارة التركيز والأهداف والمهام خطوة بخطوة بدون تشتت أو إرهاق ذهني.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/icons/icon-192.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#121012',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={`${cairo.variable} ${arefRuqaa.variable}`}>
      <body className="font-cairo antialiased selection:bg-[var(--accent-soft)] selection:text-[var(--text-primary)]">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
