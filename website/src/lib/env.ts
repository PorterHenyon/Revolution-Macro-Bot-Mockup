export const isProd = () => process.env.NODE_ENV === "production";
export const siteUrl = () => (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const requireMfa = () => process.env.REQUIRE_ADMIN_MFA !== "0";
export const retentionDays = () => Number(process.env.RETENTION_DAYS) || 365;

export function authSecret(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 32) return s;
  if (isProd()) throw new Error("AUTH_SECRET must be set to at least 32 characters in production.");
  return "development-only-secret-never-use-in-production";
}
export const supportDays = () => Number(process.env.SUPPORT_RETENTION_DAYS) || 30;
export const missingDiscord = () => ["DISCORD_CLIENT_ID", "DISCORD_CLIENT_SECRET", "DISCORD_GUILD_ID", "DISCORD_ROLES"].filter((k) => !process.env[k]);
export const discordEnabled = () => missingDiscord().length === 0;
