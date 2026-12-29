import { beforeAll, describe, expect, it } from "vitest";

process.env.PGLITE_DIR = "memory://";

const { asSystem, asUser } = await import("@/lib/db");
const support = await import("@/lib/services/support");
const team = await import("@/lib/services/team");
const accounts = await import("@/lib/services/accounts");
const { mask, readAttachments, readDocument } = await import("@/lib/files");
const { getOrg } = await import("@/lib/queries");

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const PDF = new TextEncoder().encode("%PDF-1.7 test");
const form = (...files: [Uint8Array | string, string][]) => { const f = new FormData(); for (const [d, n] of files) f.append("files", new File([d as BlobPart], n)); return f; };
const doc = async (d: Uint8Array = PDF) => { const f = new FormData(); f.append("file", new File([d as BlobPart], "c.pdf")); return readDocument(f); };

async function user(email: string, ...permissions: string[]) {
  return asSystem(async (tx) => {
    const [u] = await tx.query<{ id: string }>("insert into users (email, password_hash, display_name, email_verified_at) values ($1,'x',$1,now()) returning id", [email]);
    for (const p of permissions) await tx.query("insert into user_permissions (user_id, permission) values ($1,$2)", [u.id, p]);
    return u.id;
  });
}
const open = (name: string, files: Awaited<ReturnType<typeof readAttachments>> = []) => support.openTicket({ name, category: "bug", body: "It stops after a minute" }, files);
const numberOf = async (token: string) => (await support.ticketForVisitor(token))!.number;

let helper: string, dev: string, boss: string, outsider: string, role: number;
beforeAll(async () => {
  helper = await user("helper@test.local", "support.tickets");
  dev = await user("dev@test.local", "support.bugs");
  boss = await user("boss@test.local", "staff.manage");
  outsider = await user("outsider@test.local", "org.manage", "applications.review");
  role = (await getOrg()).roles.find((r) => r.slug === "support-staff")!.id;
});

describe("uploads", () => {
  it("judges files by content, not name", async () => {
    await expect(readAttachments(form(["<script>alert(1)</script>", "cat.png"]))).rejects.toThrow(/can't be attached/);
    await expect(readAttachments(form([new Uint8Array([77, 90, 0, 0]), "run.log"]))).rejects.toThrow(/not a text file/);
    await expect(readAttachments(form([new Uint8Array(5 * 1024 * 1024 + 1), "a.log"]))).rejects.toThrow(/over 5 MB/);
    await expect(doc(new TextEncoder().encode("<html>"))).rejects.toThrow(/must be a PDF/);
    expect((await readAttachments(form([PNG, "notes.txt"])))[0]).toMatchObject({ kind: "image", mime: "image/png" });
  });
  it("hides personal details in logs before storing them", async () => {
    const [f] = await readAttachments(form(["C:\\Users\\John Smith\\macro\ntoken=abc123 mail me@x.com from 10.0.0.5", "a.log"]));
    const text = new TextDecoder().decode(f.data);
    for (const secret of ["John", "Smith", "abc123", "me@x.com", "10.0.0.5"]) expect(text).not.toContain(secret);
    expect(text).toContain("macro");
    expect(mask("nothing private")).toBe("nothing private");
  });
});

describe("tickets", () => {
  it("only opens with the right link, and never shows private notes", async () => {
    const token = await open("alice", await readAttachments(form([PNG, "shot.png"])));
    const n = await numberOf(token);
    await support.staffReply(helper, n, "secret note", { note: true, files: await readAttachments(form([PNG, "private.png"])) });
    await support.staffReply(helper, n, "Try restarting");
    const view = (await support.ticketForVisitor(token))!;
    expect(view.status).toBe("waiting");
    expect(JSON.stringify(view)).not.toMatch(/secret note|private\.png|test\.local.*email|token_hash/);
    expect(await support.ticketForVisitor("wrong")).toBeNull();

    const files = (await support.getTicket(helper, n))!.messages.flatMap((m) => m.files);
    const shot = files.find((f) => f.name === "shot.png")!, hidden = files.find((f) => f.name === "private.png")!;
    expect(await support.visitorFile(token, shot.id)).not.toBeNull();
    expect(await support.visitorFile(token, hidden.id)).toBeNull();
    const other = await open("bob");
    expect(await support.visitorFile(other, shot.id)).toBeNull();
    expect(await support.staffFile(helper, shot.id)).not.toBeNull();
    expect(await support.staffFile(outsider, shot.id)).toBeNull();
  });
  it("keeps other admins and visitors out", async () => {
    const n = await numberOf(await open("carol"));
    expect(await support.getTicket(outsider, n)).toBeNull();
    expect((await support.listTickets(outsider, "open")).tickets).toHaveLength(0);
    await expect(support.staffReply(outsider, n, "hi")).rejects.toThrow(/can't open/);
    expect(await asUser(null, (tx) => tx.query("select * from support_tickets"))).toHaveLength(0);
    expect(await asUser(null, (tx) => tx.query("select * from support_files"))).toHaveLength(0);
  });
  it("asks for logs, passes the bug to the developer and brings the answer back", async () => {
    const token = await open("dave");
    const n = await numberOf(token);
    expect(await support.getTicket(dev, n)).toBeNull();
    await support.staffReply(helper, n, "Please attach your log", { logs: true });
    expect((await support.ticketForVisitor(token))!.logs_requested).toBe(true);
    await support.visitorReply(token, "", await readAttachments(form(["line 1", "macro.log"])));
    expect(await support.ticketForVisitor(token)).toMatchObject({ logs_requested: false, status: "open" });

    await support.sendToDeveloper(helper, n, { title: "Stops early", details: "Start it and wait" });
    expect((await support.listBugs(dev, false))[0]).toMatchObject({ number: n, logs: 1, status: "new" });
    const log = (await support.getTicket(dev, n))!.messages.flatMap((m) => m.files)[0];
    expect(await support.staffFile(dev, log.id)).not.toBeNull();
    await expect(support.updateBug(dev, n, "needs_info", "")).rejects.toThrow(/Say what you need/);
    await support.updateBug(dev, n, "fixed", "In the next update");
    const t = (await support.getTicket(helper, n))!;
    expect(t.ticket.status).toBe("open");
    expect(t.messages.at(-1)).toMatchObject({ kind: "note", body: "Developer: Fixed\nIn the next update" });
    expect(JSON.stringify(await support.ticketForVisitor(token))).not.toContain("next update");
  });
  it("counts each person helped once, takes it back on reopen and keeps totals after erasing", async () => {
    const who = await user("counter@test.local", "support.tickets");
    const tokens = [await open("Erin"), await open("@erin"), await open("frank")];
    for (const t of tokens) await support.solveTicket(who, await numberOf(t));
    expect(await team.myStats(who)).toMatchObject({ helped: 2, solved: 3, open: 0 });
    await support.visitorReply(tokens[2], "Still broken", []);
    expect(await team.myStats(who)).toMatchObject({ helped: 1, solved: 2, open: 1 });
    await asSystem((tx) => tx.query("update support_tickets set solved_at = now() - interval '40 days' where assignee_id = $1 and status = 'solved'", [who]));
    expect(await support.eraseOldTickets(30)).toBe(2);
    expect(await support.ticketForVisitor(tokens[0])).toBeNull();
    expect(await team.myStats(who)).toMatchObject({ helped: 1, solved: 2 });
    expect(await asSystem((tx) => tx.query("select 1 from support_tickets where lower(name) like '%erin%'"))).toHaveLength(0);
  });
});

describe("staff", () => {
  it("runs onboarding from invite to answering tickets", async () => {
    await expect(team.addMember(helper, { name: "N", email: "new@test.local", roleId: role })).rejects.toThrow(/permission/);
    const { id, link } = await team.addMember(boss, { name: "New", email: "new@test.local", roleId: role });
    await accounts.resetPassword(new URL(link!).searchParams.get("token")!, "a long enough password");
    await expect(team.newInvite(boss, id)).rejects.toThrow(/already set up/);
    expect(await team.myProfile(id)).toMatchObject({ position: "Support Staff", status: "onboarding" });

    await team.addContract(boss, id, "Contract", await doc());
    await team.saveDetails(id, { name: "New", discord: "newbie" });
    await team.uploadSigned(id, await doc());
    await expect(team.activate(boss, id)).rejects.toThrow(/Approve their signed contract/);
    const signed = (await team.documentsOf(boss, id)).find((d) => d.kind === "signed")!;
    await expect(team.reviewDocument(id, signed.id, true)).rejects.toThrow(/permission/);
    await team.reviewDocument(boss, signed.id, true);
    await expect(team.activate(boss, id)).rejects.toThrow(/support guide/);
    await team.markGuideRead(id);
    expect((await support.listTickets(id, "solved")).counts.open).toBe(0);
    await team.activate(boss, id);
    expect((await support.listTickets(id, "open")).tickets.length).toBeGreaterThan(0);

    // Contracts: the owner and managers only.
    expect(await team.openDocument(id, signed.id, false)).not.toBeNull();
    expect(await team.openDocument(boss, signed.id, true)).not.toBeNull();
    expect(await team.openDocument(boss, signed.id, false)).toBeNull();
    for (const other of [helper, dev, outsider]) {
      expect(await team.openDocument(other, signed.id, true)).toBeNull();
      expect(await team.documentsOf(other, id)).toHaveLength(0);
    }
    await team.removeMember(boss, id);
    expect((await support.listTickets(id, "open")).tickets).toHaveLength(0);
    expect(await team.myProfile(id)).toBeNull();
  });
  it("never hands out a link into an account someone already uses", async () => {
    const { link } = await team.addMember(boss, { name: "X", email: "outsider@test.local", roleId: role });
    expect(link).toBeNull();
    // An address someone else registered but never confirmed: their password stops working.
    await accounts.register({ name: "Squatter", email: "wanted@test.local", password: "squatter password" });
    expect((await team.addMember(boss, { name: "Real", email: "wanted@test.local", roleId: role })).link).toMatch(/token=/);
    await expect(accounts.signIn("wanted@test.local", "squatter password", "")).rejects.toThrow(/incorrect/);
  });
  it("does not let someone approve their own contract", async () => {
    await asSystem((tx) => tx.query("insert into staff_profiles (user_id, role_id) values ($1,$2)", [boss, role]));
    await team.uploadSigned(boss, await doc());
    await expect(team.reviewDocument(boss, (await team.documentsOf(boss, boss))[0].id, true)).rejects.toThrow(/Someone else/);
  });
});
