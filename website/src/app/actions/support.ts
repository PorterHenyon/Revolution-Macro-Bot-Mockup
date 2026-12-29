"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { attempt, type ActionState } from "@/lib/action";
import { sha256 } from "@/lib/crypto";
import { supportDays } from "@/lib/env";
import { readAttachments, readDocument } from "@/lib/files";
import { rateLimit } from "@/lib/ratelimit";
import * as support from "@/lib/services/support";
import * as team from "@/lib/services/team";
import { clientId, requireTeam } from "@/lib/session";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function openTicketAction(_: ActionState, f: FormData): Promise<ActionState> {
  let token = "";
  const r = await attempt("", async () => {
    if (s(f, "website")) return; // honeypot
    const client = await clientId();
    await rateLimit("ticket", client, client === "unknown" ? 200 : 6, 3600);
    token = await support.openTicket({ name: s(f, "name"), category: s(f, "category"), body: s(f, "body"), version: s(f, "version"), email: s(f, "email").trim() }, await readAttachments(f));
    // Clears out old solved tickets here too, for hosts where nobody schedules `npm run retention`.
    await support.eraseOldTickets(supportDays()).catch((err) => console.error("Clearing old tickets failed:", err));
  });
  if (r?.error) return r;
  redirect(token ? `/support/t/${token}?new=1` : "/support");
}
export async function visitorReplyAction(token: string, _: ActionState, f: FormData) {
  const r = await attempt("Sent.", async () => {
    await rateLimit("ticket-reply", sha256(token), 30, 3600);
    await support.visitorReply(token, s(f, "body"), await readAttachments(f));
  });
  revalidatePath("/support/t/[token]", "page");
  return r;
}
export async function visitorSolvedAction(token: string) {
  const r = await attempt("Glad it's sorted.", () => support.visitorSolved(token));
  revalidatePath("/support/t/[token]", "page");
  return r;
}

async function staff(ok: string, permissions: string[], fn: (actor: string) => Promise<unknown>) {
  const user = await requireTeam(...permissions);
  const r = await attempt(ok, () => fn(user.id));
  revalidatePath("/staff", "layout");
  return r;
}
const TICKETS = ["support.tickets", "support.bugs"], MANAGE = ["staff.manage"];

export async function staffReplyAction(number: number, _: ActionState, f: FormData) {
  return staff(s(f, "as") === "note" ? "Note saved." : "Sent.", TICKETS, async (a) =>
    support.staffReply(a, number, s(f, "body"), { note: s(f, "as") === "note", files: await readAttachments(f) }));
}
export async function askLogsAction(number: number, _: ActionState, f: FormData) {
  return staff("Asked for logs.", ["support.tickets"], (a) => support.staffReply(a, number, s(f, "body"), { logs: true }));
}
export async function takeAction(number: number) { return staff("Updated.", ["support.tickets"], (a) => support.takeTicket(a, number)); }
export async function assignAction(number: number, _: ActionState, f: FormData) {
  return staff("Assigned.", ["support.supervise"], (a) => support.assignTicket(a, number, s(f, "userId")));
}
export async function solveAction(number: number) { return staff("Solved.", ["support.tickets"], (a) => support.solveTicket(a, number)); }
export async function sendBugAction(number: number, _: ActionState, f: FormData) {
  return staff("Sent to the developer.", ["support.tickets"], (a) => support.sendToDeveloper(a, number, { title: s(f, "title"), details: s(f, "details") }));
}
export async function bugAction(number: number, _: ActionState, f: FormData) {
  return staff("Updated.", ["support.bugs"], (a) => support.updateBug(a, number, s(f, "status"), s(f, "note")));
}

export async function detailsAction(_: ActionState, f: FormData) { return staff("Saved.", [], (a) => team.saveDetails(a, { name: s(f, "name"), discord: s(f, "discord") })); }
export async function guideAction() { return staff("Done.", [], (a) => team.markGuideRead(a)); }
export async function uploadSignedAction(_: ActionState, f: FormData) { return staff("Uploaded. Your manager will check it.", [], async (a) => team.uploadSigned(a, await readDocument(f))); }

export async function addMemberAction(_: ActionState, f: FormData): Promise<ActionState> {
  let link: string | null = null;
  const r = await staff("Added. They can sign in with the account they already have.", MANAGE, async (a) => {
    ({ link } = await team.addMember(a, { name: s(f, "name"), email: s(f, "email"), roleId: Number(s(f, "roleId")) }));
  });
  return link ? { ok: `Added. Send them this link privately. It works once, for three days:\n${link}` } : r;
}
export async function inviteAction(userId: string): Promise<ActionState> {
  let link = "";
  const r = await staff("", MANAGE, async (a) => { link = await team.newInvite(a, userId); });
  return link ? { ok: `Send them this link privately. It works once, for three days:\n${link}` } : r;
}
export async function contractAction(userId: string, _: ActionState, f: FormData) { return staff("Added.", MANAGE, async (a) => team.addContract(a, userId, s(f, "title"), await readDocument(f))); }
export async function reviewAction(id: string, approve: boolean) { return staff(approve ? "Approved." : "Sent back.", MANAGE, (a) => team.reviewDocument(a, id, approve)); }
export async function removeDocAction(id: string) { return staff("Deleted.", MANAGE, (a) => team.removeDocument(a, id)); }
export async function positionAction(userId: string, _: ActionState, f: FormData) { return staff("Saved.", MANAGE, (a) => team.setPosition(a, userId, Number(s(f, "roleId")))); }
export async function activateAction(userId: string) { return staff("Onboarding finished.", MANAGE, (a) => team.activate(a, userId)); }
export async function letBackInAction(userId: string) { return staff("They can sign in with Discord again.", MANAGE, (a) => team.letBackIn(a, userId)); }
export async function removeMemberAction(userId: string) { return staff("Removed.", MANAGE, (a) => team.removeMember(a, userId)); }
