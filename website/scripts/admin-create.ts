// Creates (or resets the password of) an account with full access. Run by whoever operates the server.
//   npm run admin:create -- you@example.com "Your Name"
import "./env";
import { randomBytes } from "node:crypto";
import { asSystem, closeDb } from "../src/lib/db";
import { hashPassword } from "../src/lib/crypto";
import { PERMISSIONS } from "../src/lib/labels";

const [email, name] = process.argv.slice(2);
if (!email?.includes("@") || !name) {
  console.error('Usage: npm run admin:create -- you@example.com "Your Name"');
  process.exit(1);
}
const password = process.env.ADMIN_PASSWORD || randomBytes(15).toString("base64url");
if (password.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
const hash = await hashPassword(password);
await asSystem(async (tx) => {
  const [u] = await tx.query<{ id: string }>(
    `insert into users (email, password_hash, display_name, email_verified_at) values ($1,$2,$3, now())
     on conflict (email) do update set password_hash = excluded.password_hash, email_verified_at = now(), totp_enabled = false, totp_secret_enc = null, totp_last_step = null
     returning id`, [email.toLowerCase(), hash, name]);
  await tx.query("delete from sessions where user_id = $1", [u.id]);
  for (const p of Object.keys(PERMISSIONS))
    await tx.query("insert into user_permissions (user_id, permission) values ($1,$2) on conflict do nothing", [u.id, p]);
});
await closeDb();
console.log(`Full-access account ready: ${email}`);
if (!process.env.ADMIN_PASSWORD) console.log(`Temporary password (shown once): ${password}`);
console.log("Sign in, then enrol an authenticator app under Account → Security.");
