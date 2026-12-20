import type { NextConfig } from "next";

const DEMO = process.env.NEXT_PUBLIC_DEMO === "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Static try-out build: `NEXT_PUBLIC_DEMO=1 next build` -> out/ (no backend, relative asset paths).
  ...(DEMO ? { output: "export" as const, assetPrefix: ".", images: { unoptimized: true } } : {}),
  poweredByHeader: false,
  ...(DEMO ? {} : { async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Educational-Use-Only", value: "true" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  } }),
};

export default nextConfig;
