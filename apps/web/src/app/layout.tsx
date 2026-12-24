import type { Metadata, Viewport } from 'next';
import { Quicksand as Font } from 'next/font/google';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';
import { AppShell } from '@/components/AppShell';
import { Providers } from './providers';
import './globals.css';

const font = Font({
  weight: '500',
  subsets: ['latin'],
  display: 'swap',
  variable: '--nutrition-font-face',
});

const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/$/, '');

export const metadata: Metadata = {
  title: 'twig.log',
  description: 'Local-first calorie and nutrient tracker',
  applicationName: 'twig.log',
  icons: {
    icon: [
      { url: `${basePath}/favicon.svg`, type: 'image/svg+xml' },
      { url: `${basePath}/favicon.png`, type: 'image/png', sizes: '32x32' },
    ],
    apple: `${basePath}/icons/icon-192.png`,
  },
  appleWebApp: {
    capable: true,
    title: 'twig.log',
    statusBarStyle: 'black-translucent',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: '#0F1412',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${font.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <AppRouterCacheProvider>
          <Providers>
            <AppShell>{children}</AppShell>
          </Providers>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
