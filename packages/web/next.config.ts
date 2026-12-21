import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // Files opened by path at runtime, which tracing misses: Chromium for Vercel functions (brotli files) and
  // playwright-core's browsers.json (required dynamically, so every page that imports core fails without it).
  outputFileTracingIncludes: {
    '/**': ['./node_modules/@sparticuz/chromium/bin/**', '../../node_modules/.pnpm/playwright-core@*/node_modules/playwright-core/**'],
  },
  serverExternalPackages: ['@legalized/core', 'axe-core'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default config;
