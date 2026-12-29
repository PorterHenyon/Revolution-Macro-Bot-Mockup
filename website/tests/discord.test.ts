import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

process.env.PGLITE_DIR = "memory://";
Object.assign(process.env, { DISCORD_CLIENT_ID: "app", DISCORD_CLIENT_SECRET: "shh", DISCORD_GUILD_ID: "99999",
  DISCORD_ROLES: "10001=founder-ceo, 10002=lead-developer,10003=head-of-staff, 10004=support-staff, 10005=moderator, junk, 1=x" });

const { asSystem } = await import("@/lib/db");
const discord = await import("@/lib/services/discord");
const accounts = await import("@/lib/services/accounts");
const team = await import("@/lib/services/team");

const person = (id: string, roles: string[] | null, more = {}) => ({ id, username: `user${id}`, name: `User ${id}`, mfa: true, roles, ...more });
async function enter(p: ReturnType<typeof person>, connectTo?: string) {
  const r = await discord.signInWithDiscord(p, connectTo);
  if ("refused" in r) return r.refused;
  return (await accounts.userForToken(r.token))!;
}
type User = Exclude<Awaited<ReturnType<typeof enter>>, string>;
const perms = (u: unknown) => (u as User).permissions.map((p) => p.permission).sort();
async function account(email: string, ...permissions: string[]) {
  return asSystem(async (tx) => {
    const [u] = await tx.query<{ id: string }>("insert into users (email, password_hash, display_name, email_verified_at) values ($1,'x',$1,now()) returning id", [email]);
    for (const p of permissions) await tx.query("insert into user_permissions (user_id, permission) values ($1,$2)", [u.id, p]);
    return u.id;
  });
}
let owner: string;
beforeAll(async () => { owner = await account("owner@test.local", "users.manage", "staff.manage"); });
afterEach(() => vi.unstubAllGlobals());

describe("reading Discord", () => {
  it("ignores broken role settings", () => expect(discord.roleMap().map(([, s]) => s)).toEqual(["founder-ceo", "lead-developer", "head-of-staff", "support-staff", "moderator"]));
  it("reads roles once and gives the token back", async () => {
    const calls: string[] = [];
    let member = 200;
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(url.replace("https://discord.com/api/v10", ""));
      if (url.endsWith("/oauth2/token")) return Response.json({ access_token: "t" });
      if (url.endsWith("/member")) return Response.json({ roles: ["10004"], nick: "Nick" }, { status: member });
      return Response.json({ id: "55555", username: "sam", mfa_enabled: true });
    });
    expect(await discord.readPerson("c")).toEqual({ id: "55555", username: "sam", name: "Nick", mfa: true, roles: ["10004"] });
    expect(calls.at(-1)).toBe("/oauth2/token/revoke");
    member = 404;
    expect((await discord.readPerson("c")).roles).toBeNull();
    member = 500; // an outage must not look like someone losing their role
    await expect(discord.readPerson("c")).rejects.toThrow(/roles failed/);
  });
});

describe("roles decide access", () => {
  it("turns away people without a staff role and creates nothing", async () => {
    expect(await enter(person("20001", null))).toBe("notmember");
    expect(await enter(person("20001", ["77777"]))).toBe("norole");
    expect(await asSystem((tx) => tx.query("select 1 from users where discord_id = '20001'"))).toHaveLength(0);
  });
  it("starts support staff in onboarding without tickets", async () => {
    const u = (await enter(person("20002", ["10004"]))) as User;
    expect(u).toMatchObject({ team: "onboarding", viaDiscord: true, discordOnly: true, mfa: true, verified: false });
    expect(perms(u)).toEqual([]);
    expect(await team.myProfile(u.id)).toMatchObject({ position: "Support Staff", discord: "user20002", linked: true });
    await expect(team.setPosition(owner, u.id, 1)).rejects.toThrow(/Discord role/);
  });
  it("follows promotions and losses", async () => {
    const head = (await enter(person("20003", ["10003"]))) as User;
    expect(perms(head)).toEqual(["staff.manage", "support.tickets"]);
    const both = await enter(person("20003", ["10005", "10002"]));
    expect(perms(both)).toEqual(["support.bugs"]);
    expect(await team.myProfile(head.id)).toMatchObject({ position: "Lead Developer" });
    const { token } = (await discord.signInWithDiscord(person("20003", ["10002"]))) as { token: string };
    expect(await enter(person("20003", []))).toBe("norole");
    expect(await accounts.userForToken(token)).toBeNull();
    expect(await asSystem((tx) => tx.query("select 1 from user_permissions where user_id = $1", [head.id]))).toHaveLength(0);
    expect(perms(await enter(person("20003", ["10002"])))).toEqual(["support.bugs"]);
  });
  it("keeps someone out after a manager removes them, until let back in", async () => {
    const u = (await enter(person("20004", ["10004"]))) as User;
    await team.removeMember(owner, u.id);
    expect(await enter(person("20004", ["10004"]))).toBe("removed");
    await team.letBackIn(owner, u.id);
    expect(await enter(person("20004", ["10004"]))).toMatchObject({ team: "onboarding" });
  });
  it("keeps permissions given by hand when the role changes", async () => {
    const { grantPreset } = await import("@/lib/services/admin");
    const u = (await enter(person("20006", ["10003"]))) as User;
    await grantPreset(owner, { email: "@user20006", preset: "", permission: "support.tickets", departmentId: null });
    expect(perms(await enter(person("20006", ["10005"])))).toEqual(["support.tickets"]);
    expect(u.team).toBe("active");
  });
  it("needs Discord two-factor to count as two-step sign-in", async () => {
    expect(await enter(person("20005", ["10004"], { mfa: false }))).toMatchObject({ mfa: false });
  });
});

describe("connecting an existing account", () => {
  it("adds Discord to the owner, who keeps full access without a role", async () => {
    expect(perms(await enter(person("30001", ["10001"]), owner))).toEqual(["staff.manage", "support.bugs", "support.tickets", "users.manage"]);
    expect(perms(await enter(person("30001", [])))).toEqual(["staff.manage", "users.manage"]);
  });
  it("cannot take over another account or skip its authenticator", async () => {
    const other = await account("other@test.local");
    expect(await enter(person("30001", ["10001"]), other)).toBe("taken");
    expect(await enter(person("30002", ["10001"]), owner)).toBe("taken");
    await asSystem((tx) => tx.query("update users set totp_enabled = true where id = $1", [owner]));
    expect(await enter(person("30001", ["10001"], { mfa: false }))).toBe("twofactor");
  });
  it("blocks the made-up addresses from email sign-up", async () => {
    await expect(accounts.register({ name: "x", email: "discord-20009@discord.invalid", password: "a long enough password" })).rejects.toThrow();
  });
});
