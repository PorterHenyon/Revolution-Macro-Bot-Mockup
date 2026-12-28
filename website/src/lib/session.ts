import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { userForToken, type SessionUser } from "./services/accounts";
import { isProd, requireMfa } from "./env";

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
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = await sessionToken();
  return token ? userForToken(token) : null;
});

export async function requireUser(next = "/account/applications") {
  return (await currentUser()) ?? redirect(`/sign-in?next=${encodeURIComponent(next)}`);
}

export const isStaff = (u: SessionUser | null) => !!u && u.permissions.length > 0;
export const hasPermission = (u: SessionUser, p: string) => u.permissions.some((x) => x.permission === p);

/** Admin pages and actions. The database re-checks every individual operation. */
export async function requireStaff(permission?: string): Promise<SessionUser> {
  const user = await requireUser("/admin/careers");
  if (!isStaff(user)) redirect("/account/applications");
  if (requireMfa() && !user.mfa) redirect("/account/security?required=1");
  if (permission && !hasPermission(user, permission)) redirect("/admin/careers");
  return user;
}

export async function clientId() {
  if (process.env.TRUST_PROXY !== "1") return "unknown";
  return (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
