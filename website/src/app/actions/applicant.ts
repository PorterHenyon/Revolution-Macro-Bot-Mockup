"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { attempt, type ActionState } from "@/lib/action";
import * as accounts from "@/lib/services/accounts";
import * as apps from "@/lib/services/applications";
import { sendContact } from "@/lib/services/contact";
import { clearSession, clientId, requireUser } from "@/lib/session";
import { rateLimit } from "@/lib/ratelimit";
import type { ApplicationInput } from "@/lib/application-schema";

export async function applyAction(listingId: number, values: ApplicationInput, honeypot: string): Promise<ActionState> {
  const user = await requireUser("/careers");
  let id = "";
  const result = await attempt("Submitted", async () => {
    if (honeypot) return;
    await rateLimit("apply", user.id, 6, 3600);
    id = await apps.submitApplication(user, Number(listingId), values);
  });
  if (result?.error) return result;
  redirect(id ? `/account/applications/${id}?submitted=1` : "/account/applications");
}

export async function withdrawAction(id: string): Promise<ActionState> {
  const user = await requireUser();
  const r = await attempt("Application withdrawn.", () => apps.withdraw(user.id, id));
  revalidatePath("/account/applications");
  return r;
}

export async function replyAction(id: string, _: ActionState, f: FormData) {
  const user = await requireUser();
  const r = await attempt("Message sent.", async () => {
    await rateLimit("reply", user.id, 20, 3600);
    await apps.reply(user.id, id, String(f.get("body") ?? ""));
  });
  revalidatePath(`/account/applications/${id}`);
  return r;
}

export async function contactAction(_: ActionState, f: FormData) {
  return attempt("Message sent. No response time is promised.", async () => {
    if (f.get("website")) return;
    await sendContact(Object.fromEntries(f), await clientId());
  });
}

export async function startMfaAction(): Promise<{ secret?: string; uri?: string; error?: string }> {
  const user = await requireUser("/account/security");
  let out: { secret?: string; uri?: string } = {};
  const r = await attempt("", async () => { out = await accounts.startMfa(user.id); });
  return r?.error ? { error: r.error } : out;
}
export async function confirmMfaAction(_: ActionState, f: FormData) {
  const user = await requireUser("/account/security");
  const r = await attempt("Multifactor authentication is on.", () => accounts.confirmMfa(user.id, String(f.get("code") ?? "")));
  revalidatePath("/account/security");
  return r;
}
export async function deleteAccountAction(_: ActionState, f: FormData) {
  const user = await requireUser("/account/security");
  const r = await attempt("Deleted", () => accounts.deleteAccount(user.id, String(f.get("password") ?? "")));
  if (r?.error) return r;
  await clearSession();
  redirect("/");
}
