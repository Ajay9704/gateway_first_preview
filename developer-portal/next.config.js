/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  experimental: {
    appDir: true,
  },
  env: {
    GATEWAY_API_URL: process.env.GATEWAY_API_URL || 'http://localhost:3000',
  },
}

module.exports = nextConfig