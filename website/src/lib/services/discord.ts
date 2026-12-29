import { randomBytes } from "node:crypto";
import { asSystem, type Tx } from "../db";
import { audit } from "../audit";
import { hashPassword } from "../crypto";
import { siteUrl } from "../env";
import { grantRoleAccess } from "./team";
import { startSession } from "./accounts";

const API = "https://discord.com/api/v10";

/** DISCORD_ROLES is "discordRoleId=staff-role, ..." with the highest role first. */
export function roleMap(raw = process.env.DISCORD_ROLES ?? ""): [string, string][] {
  return raw.split(",").map((x) => x.trim().split("=").map((y) => y.trim())).filter((p): p is [string, string] => p.length === 2 && /^\d{5,25}$/.test(p[0]) && /^[a-z0-9-]+$/.test(p[1]));
}
const redirectUri = () => `${siteUrl()}/auth/discord/callback`;

export function authorizeUrl(state: string) {
  const q = new URLSearchParams({ response_type: "code", client_id: process.env.DISCORD_CLIENT_ID!, scope: "identify guilds.members.read", redirect_uri: redirectUri(), state });
  return `https://discord.com/oauth2/authorize?${q}`;
}

export type DiscordPerson = { id: string; username: string; name: string; mfa: boolean; roles: string[] | null };

/** Trades the one-time code for the person's name and server roles, then throws Discord's token away. `roles` is null if they aren't in the server. */
export async function readPerson(code: string): Promise<DiscordPerson> {
  const auth = `Basic ${Buffer.from(`${process.env.DISCORD_CLIENT_ID}:${process.env.DISCORD_CLIENT_SECRET}`).toString("base64")}`;
  const post = (path: string, body: Record<string, string>) =>
    fetch(`${API}${path}`, { method: "POST", headers: { Authorization: auth, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body), signal: AbortSignal.timeout(10_000) });
  const res = await post("/oauth2/token", { grant_type: "authorization_code", code, redirect_uri: redirectUri() });
  if (!res.ok) throw new Error(`Discord refused the sign-in code (${res.status})`);
  const { access_token: token } = (await res.json()) as { access_token: string };
  try {
    const get = (path: string) => fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) });
    const [me, member] = await Promise.all([get("/users/@me"), get(`/users/@me/guilds/${process.env.DISCORD_GUILD_ID}/member`)]);
    if (!me.ok) throw new Error(`Discord profile failed (${me.status})`);
    if (!member.ok && member.status !== 404) throw new Error(`Discord roles failed (${member.status})`);
    const u = (await me.json()) as { id: string; username: string; global_name?: string | null; mfa_enabled?: boolean };
    const m = member.ok ? ((await member.json()) as { roles: string[]; nick?: string | null }) : null;
    return { id: u.id, username: u.username, name: (m?.nick || u.global_name || u.username).slice(0, 80), mfa: !!u.mfa_enabled, roles: m?.roles ?? null };
  } finally {
    await post("/oauth2/token/revoke", { token }).catch(() => {});
  }
}

export type Refusal = "notmember" | "norole" | "removed" | "taken" | "twofactor";
type Found = { id: string; totp_enabled: boolean };

/** Their access ends: role grants go, sessions end and unfinished tickets go back in the queue. */
async function dropStaff(tx: Tx, userId: string) {
  const gone = await tx.query("update staff_profiles set status = 'left', held_role_ids = '{}' where user_id = $1 and status <> 'left' returning 1", [userId]);
  await tx.query("delete from user_permissions where user_id = $1 and source = 'role'", [userId]);
  if (!gone.length) return;
  await tx.query("delete from sessions where user_id = $1 and via_discord", [userId]);
  await tx.query("update support_tickets set assignee_id = null where assignee_id = $1 and status <> 'solved'", [userId]);
  await audit(tx, userId, "staff.discord_role_lost", "user", userId);
}

/**
 * Signs someone in from their Discord roles, creating their staff profile the first time.
 * `connectTo` is the account already signed in, when they are adding Discord to it.
 */
export async function signInWithDiscord(p: DiscordPerson, connectTo?: string): Promise<{ refused: Refusal } | { token: string; maxAge: number }> {
  const held = roleMap().filter(([id]) => p.roles?.includes(id)).map(([, slug]) => slug);
  const unusable = await hashPassword(randomBytes(32).toString("base64url"));

  const result = await asSystem(async (tx): Promise<{ refused: Refusal } | { id: string }> => {
    let [user] = await tx.query<Found>("select id, totp_enabled from users where discord_id = $1 for update", [p.id]);
    if (connectTo && user && user.id !== connectTo) return { refused: "taken" };
    if (!user && connectTo) [user] = await tx.query<Found>("select id, totp_enabled from users where id = $1 and discord_id is null for update", [connectTo]);
    if (!user && connectTo) return { refused: "taken" }; // that account already uses another Discord
    if (user?.totp_enabled && !p.mfa) return { refused: "twofactor" }; // Discord must not be a way around their authenticator

    // The owner's own full access was given by hand and does not depend on Discord.
    const [boss] = user ? await tx.query("select 1 from user_permissions where user_id = $1 and permission = 'users.manage' and source = 'manual'", [user.id]) : [];
    const roles = await tx.query<{ id: number; slug: string }>("select id, slug from roles where slug = any($1::text[])", [held]);
    const ids = held.flatMap((slug) => roles.find((r) => r.slug === slug)?.id ?? []);
    if (ids.length < held.length) console.error("DISCORD_ROLES names a staff role that does not exist:", held.filter((h) => !roles.some((r) => r.slug === h)).join(", "));
    if (!ids.length) {
      if (user) await dropStaff(tx, user.id);
      if (!boss) return { refused: p.roles ? "norole" : "notmember" };
    }

    if (!user) [user] = await tx.query<Found>(
      "insert into users (email, password_hash, display_name) values ($1,$2,$3) returning id, totp_enabled", [`discord-${p.id}@discord.invalid`, unusable, p.name]);
    const [profile] = await tx.query<{ removed: boolean }>("select removed_at is not null as removed from staff_profiles where user_id = $1", [user.id]);
    if (profile?.removed && !boss) return { refused: "removed" };
    await tx.query("update users set discord_id = $2, discord_mfa = $3 where id = $1", [user.id, p.id, p.mfa]);

    if (ids.length) {
      const before = await tx.query<{ held_role_ids: number[] }>("select held_role_ids from staff_profiles where user_id = $1", [user.id]);
      await tx.query(
        `insert into staff_profiles (user_id, role_id, held_role_ids, discord) values ($1,$2,$3,$4)
         on conflict (user_id) do update set role_id = excluded.role_id, held_role_ids = excluded.held_role_ids, discord = excluded.discord, removed_at = null,
           status = case when staff_profiles.status <> 'left' then staff_profiles.status when staff_profiles.activated_at is null then 'onboarding' else 'active' end`,
        [user.id, ids[0], ids, p.username.slice(0, 60)]);
      await grantRoleAccess(tx, user.id);
      if (before[0]?.held_role_ids.join() !== ids.join()) await audit(tx, user.id, "staff.discord_roles", "user", user.id, { roles: held });
    }
    return { id: user.id };
  });
  return "refused" in result ? result : startSession(result.id, true);
}
