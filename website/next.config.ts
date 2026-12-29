import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  // PGlite ships a WASM build that must be loaded from node_modules, not bundled.
  // pg loads this only on Cloudflare, so the build cannot find it by following imports.
  outputFileTracingIncludes: { "/*": ["./node_modules/pg-cloudflare/**/*"] },
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  redirects: async () => [
    { source: "/help", destination: "/support", permanent: false },
    { source: "/recruitment", destination: "/", permanent: false },
    { source: "/careers", destination: "/", permanent: false },
    { source: "/careers/:path+", destination: "/recruitment/:path+", permanent: false },
  ],
  turbopack: { root: import.meta.dirname },
  experimental: { agentUpgrade: false, // Tickets and contracts carry files; each upload is checked against its own smaller limit.
    serverActions: { bodySizeLimit: "22mb" }, proxyClientMaxBodySize: "22mb" },
};
export default config;
