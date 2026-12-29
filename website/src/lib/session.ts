import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { onWorkers } from "./db";
import { userForToken, type SessionUser } from "./services/accounts";
import { discordEnabled, isProd, requireMfa } from "./env";
import { TEAM_PERMISSIONS } from "./labels";

const NAME = () => (isProd() ? "__Host-rm_session" : "rm_session");

export async function setSession(token: string, maxAge: number) {
  (await cookies()).set(NAME(), token, { httpOnly: true, secure: isProd(), sameSite: "lax", path: "/", maxAge });
}
export async function sessionToken() {
  return (await cookies()).get(NAME())?.value;
}
export async function clearSession() {
  (await cookies()).delete(NAME());
}
const STATE = () => (isProd() ? "__Host-rm_oauth" : "rm_oauth");
export async function setOAuthState(state: string) {
  (await cookies()).set(STATE(), state, { httpOnly: true, secure: isProd(), sameSite: "lax", path: "/", maxAge: 600 });
}
export async function takeOAuthState() {
  const jar = await cookies();
  const value = jar.get(STATE())?.value;
  if (value) jar.set(STATE(), "", { httpOnly: true, secure: isProd(), sameSite: "lax", path: "/", maxAge: 0 });
  return value;
}
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = await sessionToken();
  return token ? userForToken(token) : null;
});

export async function requireUser(next = "/account/applications") {
  return (await currentUser()) ?? redirect(`/sign-in?next=${encodeURIComponent(next)}`);
}

/** Can open the careers admin. Support permissions alone do not. */
export const isStaff = (u: SessionUser | null) => !!u && u.permissions.some((p) => !TEAM_PERMISSIONS.includes(p.permission));
/** Can open the staff area. */
export const isTeam = (u: SessionUser | null) => !!u && (!!u.team || u.permissions.some((p) => TEAM_PERMISSIONS.includes(p.permission)));
export const hasPermission = (u: SessionUser, p: string) => u.permissions.some((x) => x.permission === p);

/** Staff come in through Discord so their server role is checked. The owner keeps a password way in. */
export const needsDiscord = (u: SessionUser) => discordEnabled() && !u.viaDiscord && !hasPermission(u, "users.manage");

/** Admin pages and actions. The database re-checks every individual operation. */
export async function requireStaff(permission?: string): Promise<SessionUser> {
  const user = await requireUser("/admin/careers");
  if (!isStaff(user)) redirect("/account/applications");
  if (requireMfa() && !user.mfa) redirect("/account/security?required=1");
  if (permission && !hasPermission(user, permission)) redirect("/admin/careers");
  return user;
}

/** Staff area. With a permission it also insists on two-step sign-in, because tickets and contracts are private. */
export async function requireTeam(...anyOf: string[]): Promise<SessionUser> {
  const user = await requireUser("/staff");
  if (!isTeam(user)) redirect("/account/applications");
  if (needsDiscord(user)) redirect("/account/security?discord=1");
  if (anyOf.length) {
    if (!anyOf.some((p) => hasPermission(user, p))) redirect("/staff");
    if (requireMfa() && !user.mfa) redirect("/account/security?required=1");
  }
  return user;
}

export async function clientId() {
  // Cloudflare sets this itself on Workers; visitors cannot override it.
  if (onWorkers()) return (await headers()).get("cf-connecting-ip") ?? "unknown";
  if (process.env.TRUST_PROXY !== "1") return "unknown";
  return (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
