"use server";
// Each action identifies the caller; the service layer and row-level security authorize the operation.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { attempt, type ActionState } from "@/lib/action";
import * as admin from "@/lib/services/admin";
import * as apps from "@/lib/services/applications";
import { requireStaff } from "@/lib/session";

async function run(success: string, fn: (actorId: string) => Promise<unknown>): Promise<ActionState> {
  const user = await requireStaff();
  const r = await attempt(success, () => fn(user.id));
  revalidatePath("/", "layout");
  return r;
}
const s = (f: FormData, k: string) => String(f.get(k) ?? "");

const HOME: Record<admin.Table, string> = {
  job_listings: "/admin/careers/listings", roles: "/admin/careers/organization/roles", departments: "/admin/careers/organization/departments",
  faqs: "", contributions: "", people: "",
};

export async function saveAction(table: admin.Table, id: number | null, _: ActionState, f: FormData) {
  let saved = 0;
  const r = await run("Saved.", async (actor) => { saved = await admin.save(actor, table, id, Object.fromEntries(f)); });
  if (!r?.error && !id && HOME[table]) redirect(`${HOME[table]}/${saved}`);
  return r;
}
export async function removeAction(table: "faqs" | "people", id: number) {
  return run("Deleted.", (a) => admin.remove(a, table, id));
}
export async function listingStatusAction(id: number, _: ActionState, f: FormData) {
  return run("Listing updated.", (a) => admin.transitionListing(a, id, s(f, "action")));
}
export async function pageAction(slug: string, _: ActionState, f: FormData) {
  return run("Saved.", (a) => admin.savePage(a, slug, Object.fromEntries(f)));
}
export async function settingsAction(_: ActionState, f: FormData) {
  return run("Saved.", (a) => admin.saveSettings(a, Object.fromEntries(f)));
}
export async function statusAction(id: string, _: ActionState, f: FormData) {
  return run("Status updated.", (a) => apps.setStatus(a, id, s(f, "status")));
}
export async function noteAction(id: string, _: ActionState, f: FormData) {
  return run("Note added.", (a) => apps.addNote(a, id, s(f, "note")));
}
export async function messageAction(id: string, _: ActionState, f: FormData) {
  return run("Message sent.", (a) => apps.staffMessage(a, id, s(f, "body")));
}
export async function assignAction(id: string, _: ActionState, f: FormData) {
  return run("Reviewers updated.", (a) => apps.assignReviewer(a, id, s(f, "reviewer"), s(f, "remove") !== "1"));
}
export async function grantAction(_: ActionState, f: FormData) {
  return run("Permissions granted.", (a) => admin.grantPreset(a, {
    email: s(f, "email"), preset: s(f, "preset"), permission: s(f, "permission"), departmentId: s(f, "departmentId") ? Number(s(f, "departmentId")) : null,
  }));
}
export async function revokeAction(grantId: number) {
  return run("Permission removed.", (a) => admin.revokeGrant(a, grantId));
}
export async function handledAction(id: number) {
  return run("Marked as handled.", (a) => admin.markHandled(a, id));
}
