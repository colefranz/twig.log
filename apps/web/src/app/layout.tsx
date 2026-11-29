import type { Metadata } from 'next';
import { Quicksand as Font } from 'next/font/google';
import { AppShell } from '@/components/AppShell';
import { Providers } from './providers';
import './globals.css';

const font = Font({
  weight: '500',
  subsets: ['latin'],
  display: 'swap',
  variable: '--macros-font-face',
});

export const metadata: Metadata = {
  title: 'Calorie Tracker',
  description: 'Agent-powered calorie and macro tracker',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${font.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
