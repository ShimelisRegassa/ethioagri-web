import type { Metadata } from 'next';
import './globals.css';
import { I18nProvider } from '@/i18n';
import { AuthProvider } from '@/lib/auth';
import { ThemeProvider } from '@/lib/theme';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'EthioAgri — Ethiopian Agriculture Management & Farmer Support Platform',
  description:
    'Trilingual agricultural marketplace, farm management, market prices, weather advisories, and expert support for Ethiopia.',
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <I18nProvider>
            <AuthProvider>
              <AppShell>{children}</AppShell>
            </AuthProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
