import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

function getSiteOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  try {
    return new URL(raw).origin;
  } catch {
    return "";
  }
}

const siteOrigin = getSiteOrigin();
const scriptExtras = isProd ? "" : " 'unsafe-eval'";
const connectExtras = isProd
  ? ""
  : " ws://localhost:* http://localhost:* ws://127.0.0.1:* http://127.0.0.1:*";

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${scriptExtras} https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https://img.clerk.com https://*.supabase.co https://i.ytimg.com https://img.youtube.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' https://*.clerk.accounts.dev https://*.clerk.com https://*.client.protect.clerk.com:* https://clerk-telemetry.com https://*.supabase.co wss://*.supabase.co${siteOrigin ? ` ${siteOrigin}` : ""}${connectExtras}`,
  "worker-src 'self' blob:",
  "frame-src 'self' https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com https://www.youtube-nocookie.com https://www.youtube.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  // Allow the sandbox preview host to load dev HMR resources in development.
  ...(isProd ? {} : { allowedDevOrigins: ["127.0.0.1", "localhost"] }),
  images: {
    unoptimized: false,
    remotePatterns: [
      { protocol: "https", hostname: "img.clerk.com" },
      { protocol: "https", hostname: "**.supabase.co" },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
