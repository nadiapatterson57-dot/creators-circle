import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Trusted LAN hostname for development only. Update if your computer's IP changes.
  allowedDevOrigins: ['192.168.18.5'],
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
      },
    },
  },
};

export default nextConfig;
