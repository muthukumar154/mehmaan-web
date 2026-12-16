import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // A self-contained server (.next/standalone) for the Docker image.
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  // In dev, guests open the booking page (/book) on the API's ngrok domain,
  // which forwards to this server. Next blocks dev assets requested from any
  // other hostname, which leaves a blank page, so allow the tunnel hosts.
  allowedDevOrigins: ["*.ngrok-free.app", "*.ngrok-free.dev", "*.ngrok.app", "*.ngrok.dev"],
  // The booking page calls the API on its own origin, so it also works on the
  // public (ngrok) domain. Opened on the web app directly, forward to the API.
  async rewrites() {
    // In Docker the server reaches the API by service name (API_INTERNAL_URL),
    // while browsers use NEXT_PUBLIC_API_URL. Both are read at build time.
    // `||`, not `??`: the Dockerfile passes an unset build arg as "".
    const api = (process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000").replace(
      /\/+$/,
      "",
    );
    return [{ source: "/api/public/book/:path*", destination: `${api}/api/public/book/:path*` }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
