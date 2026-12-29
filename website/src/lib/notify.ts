import { siteUrl } from "./env";

/** Optional Discord pings. Only a ticket number and a link are sent, never what the person wrote. */
export async function ping(channel: "SUPPORT_WEBHOOK_URL" | "BUGS_WEBHOOK_URL", text: string, path: string) {
  const url = process.env[channel];
  if (!url) return;
  try {
    const res = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ content: `${text}\n${siteUrl()}${path}`, allowed_mentions: { parse: [] } }),
    });
    if (!res.ok) console.error(`${channel} was refused:`, res.status);
  } catch (err) {
    console.error(`${channel} failed:`, (err as Error).name); // a missed ping must never lose a ticket
  }
}
