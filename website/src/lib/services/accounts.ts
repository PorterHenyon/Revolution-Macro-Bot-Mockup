import { z } from "zod";
import { asSystem } from "../db";
import { hashPassword, verifyPassword, newToken, sha256, seal, unseal, newTotpSecret, matchTotp } from "../crypto";
import { sendEmail } from "../email";
import { siteUrl } from "../env";
import { UserError } from "../errors";
import { rateLimit } from "../ratelimit";

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.").max(254)).refine((v) => !v.endsWith(".invalid"), "Enter a valid email address.");
export const passwordSchema = z.string().min(12, "Use at least 12 characters.").max(200);
const nameSchema = z.string().trim().min(1, "Enter your name.").max(80);

const SESSION_HOURS = 12;

export async function issueToken(userId: string, kind: "verify" | "reset", hours: number) {
  const token = newToken();
  await asSystem(async (tx) => {
    await tx.query("delete from auth_tokens where user_id = $1 and kind = $2", [userId, kind]);
    await tx.query("insert into auth_tokens (token_hash, user_id, kind, expires_at) values ($1,$2,$3, now() + make_interval(hours => $4))",
      [sha256(token), userId, kind, hours]);
  });
  return token;
}

async function consumeToken(token: string, kind: "verify" | "reset") {
  const [row] = await asSystem((tx) => tx.query<{ user_id: string }>(
    "delete from auth_tokens where token_hash = $1 and kind = $2 and expires_at > now() returning user_id", [sha256(token), kind]));
  if (!row) throw new UserError("That link is invalid or has expired.");
  return row.user_id;
}

/** Always behaves the same whether or not the address is already registered. */
export async function register(input: { name: string; email: string; password: string }) {
  const name = nameSchema.parse(input.name);
  const email = emailSchema.parse(input.email);
  const hash = await hashPassword(passwordSchema.parse(input.password));
  const [user] = await asSystem((tx) => tx.query<{ id: string }>(
    "insert into users (email, password_hash, display_name) values ($1,$2,$3) on conflict (email) do nothing returning id", [email, hash, name]));
  if (!user) {
    await sendEmail(email, "Sign-up attempt", `Someone tried to register this address. If it was you, sign in or reset your password: ${siteUrl()}/forgot-password`);
    return;
  }
  const token = await issueToken(user.id, "verify", 24);
  await sendEmail(email, "Confirm your email", `Confirm your address: ${siteUrl()}/verify?token=${token}`);
}

export async function verifyEmail(token: string) {
  const id = await consumeToken(token, "verify");
  await asSystem((tx) => tx.query("update users set email_verified_at = now() where id = $1", [id]));
}

export async function requestReset(rawEmail: string) {
  const email = emailSchema.parse(rawEmail);
  await rateLimit("reset", email, 3, 3600);
  const [user] = await asSystem((tx) => tx.query<{ id: string }>("select id from users where email = $1", [email]));
  if (!user) return;
  const token = await issueToken(user.id, "reset", 1);
  await sendEmail(email, "Reset your password", `Reset your password within one hour: ${siteUrl()}/reset-password?token=${token}`);
}

/** Resetting proves control of the mailbox. MFA is deliberately left in place. */
export async function resetPassword(token: string, password: string) {
  const hash = await hashPassword(passwordSchema.parse(password));
  const id = await consumeToken(token, "reset");
  await asSystem(async (tx) => {
    await tx.query("update users set password_hash = $2, email_verified_at = coalesce(email_verified_at, now()) where id = $1", [id, hash]);
    await tx.query("delete from sessions where user_id = $1", [id]);
  });
}

let dummyHash: Promise<string> | undefined;

/** Returns a new session token. Accounts with MFA also need a valid code. */
export async function signIn(rawEmail: string, password: string, code: string) {
  const email = emailSchema.parse(rawEmail);
  await rateLimit("login", email, 8, 900);
  const [user] = await asSystem((tx) => tx.query<{ id: string; password_hash: string; totp_enabled: boolean; totp_secret_enc: string | null }>(
    "select id, password_hash, totp_enabled, totp_secret_enc from users where email = $1", [email]));
  dummyHash ??= hashPassword("timing-equaliser-password");
  const ok = await verifyPassword(password, user?.password_hash ?? (await dummyHash));
  if (!user || !ok) throw new UserError("Email, password or authenticator code is incorrect.");
  if (user.totp_enabled) await useTotp(user.id, user.totp_secret_enc!, code, "Email, password or authenticator code is incorrect.");
  return startSession(user.id);
}

export async function startSession(userId: string, viaDiscord = false) {
  const token = newToken();
  await asSystem(async (tx) => {
    await tx.query("delete from sessions where expires_at < now()");
    await tx.query("insert into sessions (token_hash, user_id, expires_at, via_discord) values ($1,$2, now() + make_interval(hours => $3), $4)", [sha256(token), userId, SESSION_HOURS, viaDiscord]);
  });
  return { token, maxAge: SESSION_HOURS * 3600 };
}

async function useTotp(userId: string, sealed: string, code: string, message: string) {
  const step = matchTotp(unseal(sealed), code.replace(/\s/g, ""));
  if (step === null) throw new UserError(message);
  const rows = await asSystem((tx) => tx.query(
    "update users set totp_last_step = $2 where id = $1 and coalesce(totp_last_step, 0) < $2 returning id", [userId, step]));
  if (!rows.length) throw new UserError("That code was already used. Wait for the next one.");
}

/** Accounts made by Discord sign-in have no address of their own. */
export const isDiscordOnly = (email: string) => email.endsWith("@discord.invalid");

export type SessionUser = { id: string; email: string; name: string; verified: boolean; mfa: boolean; viaDiscord: boolean; discordOnly: boolean; team: "onboarding" | "active" | null; permissions: { permission: string; department_id: number | null }[] };

export async function userForToken(token: string): Promise<SessionUser | null> {
  return asSystem(async (tx) => {
    const [u] = await tx.query<{ id: string; email: string; display_name: string; email_verified_at: Date | null; mfa: boolean; via_discord: boolean; team: "onboarding" | "active" | null }>(
      `select u.id, u.email, u.display_name, u.email_verified_at, u.totp_enabled or (s.via_discord and u.discord_mfa) as mfa, s.via_discord, p.status as team from sessions s join users u on u.id = s.user_id
       left join staff_profiles p on p.user_id = u.id and p.status <> 'left'
       where s.token_hash = $1 and s.expires_at > now()`, [sha256(token)]);
    if (!u) return null;
    const permissions = await tx.query<SessionUser["permissions"][number]>("select permission, department_id from user_permissions where user_id = $1", [u.id]);
    return { id: u.id, email: u.email, name: u.display_name, verified: !!u.email_verified_at, mfa: u.mfa, viaDiscord: u.via_discord, discordOnly: isDiscordOnly(u.email), team: u.team, permissions };
  });
}

export async function signOut(token: string) {
  await asSystem((tx) => tx.query("delete from sessions where token_hash = $1", [sha256(token)]));
}

export async function startMfa(userId: string) {
  const secret = newTotpSecret();
  const rows = await asSystem((tx) => tx.query<{ email: string }>(
    "update users set totp_secret_enc = $2 where id = $1 and not totp_enabled returning email", [userId, seal(secret)]));
  if (!rows.length) throw new UserError("Multifactor authentication is already on.");
  return { secret, uri: `otpauth://totp/Revolution%20Macro:${encodeURIComponent(rows[0].email)}?secret=${secret}&issuer=Revolution%20Macro` };
}

export async function confirmMfa(userId: string, code: string) {
  await rateLimit("mfa", userId, 8, 900);
  const [u] = await asSystem((tx) => tx.query<{ totp_secret_enc: string | null }>("select totp_secret_enc from users where id = $1", [userId]));
  if (!u?.totp_secret_enc) throw new UserError("Start set-up first.");
  await useTotp(userId, u.totp_secret_enc, code, "That code is incorrect.");
  await asSystem((tx) => tx.query("update users set totp_enabled = true where id = $1", [userId]));
}

export async function deleteAccount(userId: string, password: string) {
  await rateLimit("delete", userId, 5, 900);
  const [u] = await asSystem((tx) => tx.query<{ password_hash: string; email: string }>("select password_hash, email from users where id = $1", [userId]));
  if (u && isDiscordOnly(u.email)) {
    if (password !== "DELETE") throw new UserError("Type DELETE to confirm.");
  } else if (!u || !(await verifyPassword(password, u.password_hash))) throw new UserError("Password is incorrect.");
  // Applications, messages and sessions cascade. Audit entries keep only the opaque id.
  await asSystem((tx) => tx.query("delete from users where id = $1", [userId]));
}
