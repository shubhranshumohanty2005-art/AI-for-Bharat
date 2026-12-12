import type { NextConfig } from "next";
import createBundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = createBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const isVercelBuild =
  process.env.VERCEL === "1" ||
  process.env.VERCEL === "true" ||
  Boolean(process.env.VERCEL_ENV);

const isProdCsp = isVercelBuild || process.env.NODE_ENV === "production";

const scriptSrc = isProdCsp
  ? "script-src 'self' 'unsafe-inline' https://apis.google.com https://accounts.google.com https://www.gstatic.com"
  : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://accounts.google.com https://www.gstatic.com http://127.0.0.1:9099 http://localhost:9099";

const connectSrc = isProdCsp
  ? "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://accounts.google.com https://apis.google.com https://www.google.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://api.groq.com https://integrate.api.nvidia.com"
  : "connect-src 'self' http://127.0.0.1:9099 http://127.0.0.1:8080 http://localhost:9099 http://localhost:8080 https://*.googleapis.com https://*.firebaseio.com https://accounts.google.com https://apis.google.com https://www.google.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://api.groq.com https://integrate.api.nvidia.com";

const frameSrc = isProdCsp
  ? "frame-src 'self' https://*.firebaseapp.com https://*.google.com"
  : "frame-src 'self' https://*.firebaseapp.com https://*.google.com http://127.0.0.1:9099 http://localhost:9099";

const securityHeaders = [
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      scriptSrc,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://*.googleusercontent.com https://www.gstatic.com",
      "font-src 'self' data:",
      connectSrc,
      frameSrc,
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  ...(isVercelBuild
    ? {
        env: {
          NEXT_PUBLIC_USE_FIREBASE_EMULATOR: "false",
          NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: "",
          NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST: "",
        },
      }
    : {}),
  async rewrites() {
    const projectId =
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "ai-for-bharat-8dee3";
    return [
      {
        source: "/__/auth/:path*",
        destination: `https://${projectId}.firebaseapp.com/__/auth/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
        ],
      },
      {
        source: "/icons/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/_next/static/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
