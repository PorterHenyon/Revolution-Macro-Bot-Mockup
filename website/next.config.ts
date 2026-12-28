import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  // PGlite ships a WASM build that must be loaded from node_modules, not bundled.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  turbopack: { root: import.meta.dirname },
  experimental: { agentUpgrade: false, serverActions: { bodySizeLimit: "200kb" } },
};
export default config;
