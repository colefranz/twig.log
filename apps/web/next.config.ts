import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';

const nextConfig: NextConfig = {
  ...(isDev
    ? {
        allowedDevOrigins: ['cole-plex'],
        async rewrites() {
          return {
            fallback: [
              {
                source: '/api/:path*',
                destination: `${process.env.API_URL ?? 'http://localhost:3001'}/api/:path*`,
              },
            ],
          };
        },
      }
    : { output: 'export', trailingSlash: true }),
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
