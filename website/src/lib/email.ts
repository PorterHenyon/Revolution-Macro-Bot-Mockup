import { isProd } from "./env";

/** Sends through Resend when configured. Development prints to the console; production never pretends to send. */
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  if (to.endsWith(".invalid")) return false; // made by Discord sign-in, there is no mailbox
  if (!emailConfigured()) {
    if (!isProd()) console.log(`\n--- email (not sent, no provider configured) ---\nTo: ${to}\nSubject: ${subject}\n\n${text}\n---\n`);
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
  });
  if (!res.ok) console.error("Email provider rejected a message:", res.status);
  return res.ok;
}
