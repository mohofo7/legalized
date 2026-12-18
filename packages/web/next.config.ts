import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // Chromium for Vercel functions ships as brotli files that are opened by path, so tracing misses them.
  outputFileTracingIncludes: { '/**': ['./node_modules/@sparticuz/chromium/bin/**'] },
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
