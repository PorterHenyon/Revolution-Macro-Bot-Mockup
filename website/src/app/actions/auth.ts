"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { attempt, type ActionState } from "@/lib/action";
import * as accounts from "@/lib/services/accounts";
import { clearSession, clientId, isTeam, sessionToken, setSession } from "@/lib/session";
import { rateLimit } from "@/lib/ratelimit";
import { emailConfigured } from "@/lib/email";
import { isProd } from "@/lib/env";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");
/** Only same-site paths, so a crafted link cannot send someone elsewhere after sign-in. */
const safeNext = (n: string) => (/^\/(?!\/)[\w\-./?=&%]*$/.test(n) ? n : "/account/applications");

export async function signInAction(_: ActionState, f: FormData): Promise<ActionState> {
  let home = "";
  const result = await attempt("", async () => {
    const client = await clientId();
    await rateLimit("login-client", client, client === "unknown" ? 200 : 30, 900);
    const { token, maxAge } = await accounts.signIn(s(f, "email"), s(f, "password"), s(f, "code"));
    await setSession(token, maxAge);
    if (!s(f, "next") && isTeam(await accounts.userForToken(token))) home = "/staff";
  });
  if (result?.error) return result;
  redirect(home || safeNext(s(f, "next")));
}

export async function signUpAction(_: ActionState, f: FormData) {
  const sent = emailConfigured()
    ? "Check your email for a confirmation link."
    : isProd() ? "Account request received. Email delivery is not configured, so an administrator must finish set-up." : "Development mode: the confirmation link was printed in the server console.";
  return attempt(sent, async () => {
    if (s(f, "website")) return; // honeypot
    const client = await clientId();
    await rateLimit("signup", client, client === "unknown" ? 50 : 5, 3600);
    await accounts.register({ name: s(f, "name"), email: s(f, "email"), password: s(f, "password") });
  });
}

export async function verifyAction(_: ActionState, f: FormData) {
  return attempt("Email confirmed. You can sign in and apply.", () => accounts.verifyEmail(s(f, "token")));
}
export async function forgotAction(_: ActionState, f: FormData) {
  return attempt("If an account exists for that address, a reset link has been sent.", () => accounts.requestReset(s(f, "email")));
}
export async function resetAction(_: ActionState, f: FormData) {
  return attempt("Password saved. Sign in to continue. Other devices were signed out.", async () => {
    z.string().min(1).parse(s(f, "token"));
    await accounts.resetPassword(s(f, "token"), s(f, "password"));
  });
}
export async function signOutAction() {
  const token = await sessionToken();
  if (token) await accounts.signOut(token);
  await clearSession();
  redirect("/");
}
