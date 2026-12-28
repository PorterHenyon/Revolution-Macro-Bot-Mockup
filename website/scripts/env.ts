// Scripts read the same .env files as Next.
import { loadEnvFile } from "node:process";
for (const f of [".env.local", ".env"]) { try { loadEnvFile(f); } catch {} }
