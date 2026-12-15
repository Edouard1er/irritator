import type { NextConfig } from 'next';
import path from 'node:path';

const config: NextConfig = {
  reactStrictMode: true,
  // Shared contracts use NodeNext .js specifiers and ship TypeScript sources.
  experimental: {
    ...(process.env.GUIERS_10F_ARCHIVES_ONLY === '0' ? { cpus: 2 } : {}),
    extensionAlias: { '.js': ['.ts', '.tsx', '.js'] },
    // Let Fastify return its bounded workshop timeout and typed native diagnostics.
    ...(process.env.GUIERS_10F_ARCHIVES_ONLY === '0' ? {
      proxyTimeout: Math.max(65_000, Number(process.env.GUIERS_TIMEOUT_MS ?? 0) + 45_000),
    } : {}),
  },
  outputFileTracingRoot: path.resolve(import.meta.dirname, '../..'),
  turbopack: { root: path.resolve(import.meta.dirname, '../..') },
  async rewrites() {
    if (process.env.GUIERS_10F_ARCHIVES_ONLY === '1') return [];
    const api = process.env.IRRITATOR_API_URL ?? 'http://127.0.0.1:3001';
    return [
      { source: '/api/v1/:path*', destination: `${api}/api/v1/:path*` },
      { source: '/api/v2/graph6d/run', destination: `${api}/api/v2/graph6d/run` },
      { source: '/api/v2/graph-generic/run', destination: `${api}/api/v2/graph-generic/run` },
      { source: '/api/v2/guiers-mobility/:path*', destination: `${api}/api/v2/guiers-mobility/:path*` },
      { source: '/api/v2/guiers-fishing/:path*', destination: `${api}/api/v2/guiers-fishing/:path*` },
      { source: '/api/v2/guiers-coupled/run', destination: `${api}/api/v2/guiers-coupled/run` },
      { source: '/api/v2/guiers-ecology/:path*', destination: `${api}/api/v2/guiers-ecology/:path*` },
      { source: '/api/v2/guiers-campaign/:path*', destination: `${api}/api/v2/guiers-campaign/:path*` },
      { source: '/api/v2/guiers-experiments/:path*', destination: `${api}/api/v2/guiers-experiments/:path*` },
      { source: '/api/v2/guiers-atelier/:path*', destination: `${api}/api/v2/guiers-atelier/:path*` },
    ];
  },
};
export default config;
