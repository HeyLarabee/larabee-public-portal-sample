import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { getConfig, siteName, siteUrl } from '@/lib/larabee';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: siteName(), template: `%s · ${siteName()}` },
  description: `Browse and take lessons from ${siteName()}.`,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Brand logo from /config.
  let brandImage: string | null = null;
  try {
    brandImage = (await getConfig()).brand_image;
  } catch {
    // Config unavailable — fall back to the wordmark.
  }

  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <header className="portal-header">
          <a href="/" className="portal-header__brand">
            {brandImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="portal-header__brand-img" src={brandImage} alt="Home" />
            ) : (
              'Portal'
            )}
          </a>
        </header>
        <main id="main" className="portal-main">{children}</main>
        <footer className="portal-footer">Powered by Larabee</footer>
      </body>
    </html>
  );
}
