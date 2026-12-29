import type { NextConfig } from "next";
import { APEX_URL } from "./src/lib/apex";

const securityHeaders = [
  // Allow same-origin framing (when served under Apex's /blitz path) and Apex-NGS directly.
  { key: "Content-Security-Policy", value: `frame-ancestors 'self' ${APEX_URL}` },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Content-Security-Policy-Report-Only",
    value:
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self';",
  },
];

const nextConfig: NextConfig = {
  basePath: "/blitz",
  async redirects() {
    return [
      {
        source: "/",
        destination: "/blitz",
        basePath: false,
        permanent: false,
      },
    ];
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
