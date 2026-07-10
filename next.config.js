/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  experimental: {
    serverComponentsExternalPackages: ["node:sqlite"],
  },
};

module.exports = nextConfig;
