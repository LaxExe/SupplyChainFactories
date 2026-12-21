import type { NextConfig } from 'next';

const isGithubPages = process.env.GITHUB_PAGES === 'true';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'export',
  images: { unoptimized: true },
  basePath: isGithubPages ? '/SupplyChainFactories' : '',
  assetPrefix: isGithubPages ? '/SupplyChainFactories/' : undefined,
};

export default nextConfig;
