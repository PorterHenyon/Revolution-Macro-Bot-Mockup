import { beforeAll, describe, expect, it } from "vitest";

process.env.PGLITE_DIR = "memory://";

const { asSystem, asUser } = await import("@/lib/db");
const admin = await import("@/lib/services/admin");
const apps = await import("@/lib/services/applications");
const accounts = await import("@/lib/services/accounts");
const { getListings, getPeople, getOrg } = await import("@/lib/queries");
const { matchTotp, totpAt } = await import("@/lib/crypto");
const { toCsv } = await import("@/lib/csv");
const { PERMISSIONS } = await import("@/lib/labels");

async function makeUser(email: string) {
  const [u] = await asSystem((tx) => tx.query<{ id: string }>(
    "insert into users (email, password_hash, display_name, email_verified_at) values ($1,'x',$1, now()) returning id", [email]));
  return { id: u.id, email, verified: true };
}
type U = Awaited<ReturnType<typeof makeUser>>;
let founder: U, modHead: U, supportHead: U, recruiter: U, alice: U, bob: U;
let modDept: number, supportDept: number, modListing: number, supportListing: number, aliceApp: string, bobApp: string;

const input = { name: "Applicant", experience: "Some", motivation: "Reasons", availability: "Evenings", consent: true as const, answers: [] };
const listing = (role_id: number, slug: string) => ({
  role_id, title: slug, slug, engagement_type: "other", paid_status: "unspecified", summary: "s", description: "d", requirements: "r", responsibilities: "r",
});

beforeAll(async () => {
  founder = await makeUser("founder@test.local");
  modHead = await makeUser("mod@test.local");
  supportHead = await makeUser("support@test.local");
  recruiter = await makeUser("recruiter@test.local");
  alice = await makeUser("alice@test.local");
  bob = await makeUser("bob@test.local");
  await asSystem(async (tx) => {
    for (const p of Object.keys(PERMISSIONS)) await tx.query("insert into user_permissions (user_id, permission) values ($1,$2)", [founder.id, p]);
  });
  const org = await getOrg();
  modDept = org.departments.find((d) => d.slug === "moderation")!.id;
  supportDept = org.departments.find((d) => d.slug === "support")!.id;
  const role = (s: string) => org.roles.find((r) => r.slug === s)!.id;
  await admin.grantPreset(founder.id, { email: modHead.email, preset: "department_head", departmentId: modDept });
  await admin.grantPreset(founder.id, { email: supportHead.email, preset: "department_head", departmentId: supportDept });
  await admin.grantPreset(founder.id, { email: recruiter.email, preset: "recruiter", departmentId: modDept });
  modListing = await admin.save(founder.id, "job_listings", null, listing(role("trial-mod"), "trial-mod-opening"));
  supportListing = await admin.save(founder.id, "job_listings", null, listing(role("support-staff"), "support-opening"));
});

describe("public data", () => {
  it("shows no listings until published, and only the people named for the chart", async () => {
    expect(await getListings()).toHaveLength(0);
    expect((await getPeople()).map((p) => p.display_name)).toEqual(["Liam", "Liam", "Yukon", "Quassit"]);
    await expect(apps.submitApplication(alice, modListing, input)).rejects.toThrow(/no longer accepting/);
    await admin.transitionListing(founder.id, modListing, "publish");
    await admin.transitionListing(founder.id, supportListing, "publish");
    expect(await getListings()).toHaveLength(2);
  });
  it("cannot read private tables as a visitor", async () => {
    for (const t of ["users", "sessions", "auth_tokens", "rate_limits"])
      await expect(asUser(null, (tx) => tx.query(`select * from ${t}`)), t).rejects.toThrow(/permission denied/);
    for (const t of ["applications", "application_reviews", "audit_log", "contact_messages", "user_permissions"])
      expect(await asUser(null, (tx) => tx.query(`select * from ${t}`)), t).toHaveLength(0);
  });
});

describe("applications", () => {
  it("accepts one application per listing", async () => {
    aliceApp = await apps.submitApplication(alice, modListing, input);
    bobApp = await apps.submitApplication(bob, supportListing, input);
    await expect(apps.submitApplication(alice, modListing, input)).rejects.toThrow(/already/);
  });
  it("keeps applicants apart", async () => {
    expect(await apps.myApplication(bob.id, aliceApp)).toBeNull();
    expect(await apps.myApplications(bob.id)).toHaveLength(1);
    await expect(apps.withdraw(bob.id, aliceApp)).rejects.toThrow();
    await expect(apps.reply(bob.id, aliceApp, "hi")).rejects.toThrow();
  });
  it("limits reviewers to their department", async () => {
    expect((await apps.reviewQueue(modHead.id)).map((a) => a.id)).toEqual([aliceApp]);
    expect((await apps.reviewQueue(supportHead.id)).map((a) => a.id)).toEqual([bobApp]);
    expect(await apps.reviewDetail(modHead.id, bobApp)).toBeNull();
    await expect(apps.addNote(modHead.id, bobApp, "n")).rejects.toThrow();
    await expect(apps.setStatus(modHead.id, bobApp, "accepted")).rejects.toThrow(/permission/);
    await expect(apps.staffMessage(modHead.id, bobApp, "m")).rejects.toThrow();
    expect(await apps.reviewQueue(alice.id)).toHaveLength(0);
  });
  it("never shows private notes to the applicant", async () => {
    await apps.addNote(modHead.id, aliceApp, "private note");
    expect(await asUser(alice.id, (tx) => tx.query("select * from application_reviews"))).toHaveLength(0);
    expect(JSON.stringify(await apps.myApplication(alice.id, aliceApp))).not.toContain("private note");
  });
  it("lets a recruiter read and note but not decide", async () => {
    expect(await apps.reviewQueue(recruiter.id)).toHaveLength(1);
    await apps.addNote(recruiter.id, aliceApp, "ok");
    await expect(apps.setStatus(recruiter.id, aliceApp, "accepted")).rejects.toThrow(/permission/);
    await expect(apps.staffMessage(recruiter.id, aliceApp, "m")).rejects.toThrow();
  });
  it("stops people reviewing their own application", async () => {
    const own = await apps.submitApplication(modHead, modListing, input);
    expect(await apps.reviewDetail(modHead.id, own)).toBeNull();
    await expect(apps.addNote(modHead.id, own, "me")).rejects.toThrow();
    await expect(apps.setStatus(modHead.id, own, "accepted")).rejects.toThrow();
  });
  it("blocks applicants from changing their own status or content", async () => {
    await expect(asUser(alice.id, (tx) => tx.query("update applications set status='accepted' where id=$1", [aliceApp]))).rejects.toThrow();
    await expect(asUser(alice.id, (tx) => tx.query("update applications set name='x', status='withdrawn' where id=$1", [aliceApp]))).rejects.toThrow();
  });
  it("exports only permitted departments", async () => {
    await expect(apps.exportCsv(modHead.id)).rejects.toThrow(/permission/);
    expect(await apps.exportCsv(founder.id)).toContain("alice@test.local");
  });
  it("supports withdrawal", async () => {
    await apps.withdraw(alice.id, aliceApp);
    await expect(apps.setStatus(modHead.id, aliceApp, "interview")).rejects.toThrow();
  });
});

describe("administration", () => {
  it("rejects writes without permission", async () => {
    await expect(admin.transitionListing(modHead.id, modListing, "close")).rejects.toThrow();
    await expect(admin.save(modHead.id, "faqs", null, { question: "q", answer: "a" })).rejects.toThrow();
    await expect(admin.grantPreset(modHead.id, { email: alice.email, preset: "founder", departmentId: null })).rejects.toThrow(/permission/);
    await expect(admin.saveSettings(modHead.id, { structure_status: "approved" })).rejects.toThrow();
  });
  it("keeps the audit log append-only and free of note text", async () => {
    const log = await admin.listAudit(founder.id);
    expect(log.length).toBeGreaterThan(5);
    expect(JSON.stringify(log)).not.toContain("private note");
    await expect(asUser(founder.id, (tx) => tx.query("delete from audit_log"))).rejects.toThrow(/permission denied/);
    expect(await admin.listAudit(modHead.id)).toHaveLength(0);
  });
  it("records reporting history and rejects cycles", async () => {
    const [ops] = await asSystem((tx) => tx.query<{ id: number }>("select id from roles where slug='head-of-operations'"));
    const [hos] = await asSystem((tx) => tx.query<{ id: number }>("select id from roles where slug='head-of-staff'"));
    await expect(asUser(founder.id, (tx) => tx.query("update roles set reports_to_role_id=$2 where id=$1", [ops.id, hos.id]))).rejects.toThrow(/cycle/);
  });
  it("requires legal approval for unpaid work", async () => {
    const [r] = await asSystem((tx) => tx.query<{ id: number }>("select id from roles where slug='bss-helper'"));
    await expect(admin.save(founder.id, "job_listings", null, { ...listing(r.id, "unpaid-one"), paid_status: "unpaid" })).rejects.toThrow();
  });
  it("keeps the last permission manager", async () => {
    const grant = (await admin.listStaffAccounts(founder.id)).find((g) => g.permission === "users.manage")!;
    await expect(admin.revokeGrant(founder.id, grant.grant_id)).rejects.toThrow(/At least one/);
  });
});

describe("accounts", () => {
  it("signs in, rejects bad passwords and requires the second factor once enrolled", async () => {
    await accounts.register({ name: "C", email: "c@test.local", password: "a long enough password" });
    await expect(accounts.signIn("c@test.local", "wrong password here", "")).rejects.toThrow(/incorrect/);
    const { token } = await accounts.signIn("c@test.local", "a long enough password", "");
    const user = (await accounts.userForToken(token))!;
    const { secret } = await accounts.startMfa(user.id);
    await accounts.confirmMfa(user.id, totpAt(secret, Math.floor(Date.now() / 30000)));
    await expect(accounts.signIn("c@test.local", "a long enough password", "")).rejects.toThrow(/incorrect/);
    await accounts.signOut(token);
    expect(await accounts.userForToken(token)).toBeNull();
  });
  it("matches the RFC 6238 vector", () => {
    expect(matchTotp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", "287082", 59_000)).toBe(1);
  });
  it("neutralises spreadsheet formulas", () => {
    expect(toCsv(["a"], [["=HYPERLINK(1)"]])).toContain(`"'=HYPERLINK(1)"`);
  });
});
