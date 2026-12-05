import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/$/, '');

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'twig.log',
    short_name: 'twig.log',
    description: 'Local-first calorie and nutrient tracker',
    id: `${basePath}/`,
    start_url: `${basePath}/`,
    scope: `${basePath}/`,
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0F1412',
    theme_color: '#0F1412',
    icons: [
      {
        src: `${basePath}/icons/icon-120.png`,
        sizes: '120x120',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `${basePath}/icons/icon-192.png`,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `${basePath}/icons/icon-512.png`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `${basePath}/icons/icon-512.png`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
