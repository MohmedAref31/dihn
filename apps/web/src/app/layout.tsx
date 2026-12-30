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
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || 'https://dihn-navy.vercel.app',
  ),
  title: 'ذِهن · مساحتك للتركيز',
  description:
    'مساحة عربية هادئة لترتيب الأفكار والمهام والتركيز خطوة بخطوة.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-64.png', sizes: '64x64', type: 'image/png' },
      { url: '/icons/icon-40.png', sizes: '40x40', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: { url: '/icons/icon-180.png', sizes: '180x180', type: 'image/png' },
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
