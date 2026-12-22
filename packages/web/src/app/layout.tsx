import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Analytics } from '@vercel/analytics/next';
import { DISCLAIMER } from '@legalized/core';
import { HeaderAction } from '@/components/HeaderAction';
import './globals.css';

const title = 'legalized · Accessibility law checker';
const description =
  'Scan a website and see which accessibility laws in the EU, US, Canada, UK, Australia, Norway, Switzerland and Japan it breaches, what failed, and how to fix it.';

export const metadata: Metadata = {
  metadataBase: new URL('https://legalized-web.vercel.app'),
  title,
  description,
  keywords: ['accessibility checker', 'WCAG', 'European Accessibility Act', 'ADA', 'Section 508', 'AODA', 'EN 301 549', 'a11y audit'],
  alternates: { canonical: '/' },
  openGraph: { type: 'website', siteName: 'legalized', title, description, url: '/' },
  twitter: { card: 'summary_large_image', title, description },
  icons: { icon: { url: '/favicon.svg', type: 'image/svg+xml' } },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Reading headers makes every page dynamic, so Next can stamp its scripts with the per-request CSP nonce.
  await headers();
  return (
    <html lang="en" data-accent="forest">
      <body>
        <a className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-20 focus:bg-paper focus:p-2" href="#main">
          Skip to main content
        </a>
        <header className="sticky top-0 z-10 flex items-center justify-between border-b-2 border-ink bg-paper px-page py-4">
          <a className="inline-flex items-center gap-3 text-xl font-black tracking-tight no-underline" href="/" aria-label="legalized, home">
            <img src="/favicon.svg" alt="" width={32} height={32} />
            legalized
          </a>
          <nav aria-label="Site" className="flex items-center gap-6 text-[0.9375rem] font-semibold">
            <a className="hidden no-underline hover:underline md:inline" href="/#finds">What it finds</a>
            <a className="hidden no-underline hover:underline md:inline" href="/#laws">Laws covered</a>
            <a className="hidden no-underline hover:underline md:inline" href="/#plugins">Plugins</a>
            <a className="hidden no-underline hover:underline md:inline" href="https://github.com/mohofo7/legalized">Source code</a>
            <HeaderAction />
          </nav>
        </header>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <footer className="field flex flex-col gap-2 px-page py-6 text-[0.9375rem] lg:flex-row lg:justify-between lg:gap-8">
          <div className="flex max-w-[80ch] flex-col gap-2">
            <p className="m-0 font-bold">
              legalized is a helper tool, not a legal reference. Its summaries of laws can be incomplete or out of date. Check the official text of
              each law, and ask a lawyer for legal advice.
            </p>
            <p className="m-0">{DISCLAIMER}</p>
          </div>
          <p className="m-0 font-bold">legalized is <a href="https://github.com/mohofo7/legalized">source available</a> under the PolyForm Shield license.</p>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
