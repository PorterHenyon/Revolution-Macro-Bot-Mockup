import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/ActionForm";
import { AdminDataTable } from "@/components/AdminDataTable";
import { Select } from "@/components/AdminFields";
import { StatusBadge } from "@/components/ui";
import { addMemberAction } from "@/app/actions/support";
import { discordEnabled, siteUrl } from "@/lib/env";
import { getOrg } from "@/lib/queries";
import { listTeam, supportTeam } from "@/lib/services/team";
import { hasPermission, requireTeam } from "@/lib/session";

export const metadata: Metadata = { title: "Team" };

export default async function Team() {
  const user = await requireTeam("staff.manage", "support.supervise");
  if (!hasPermission(user, "staff.manage")) {
    const team = await supportTeam(user.id);
    return (
      <div className="space-y-5">
        <h1 className="!text-2xl">Support team</h1>
        <AdminDataTable caption="Support team" empty="Nobody answers tickets yet." head={["Name", "Position", "People helped", "Solved", "This month", "Open now"]}
          rows={team.map((p) => ({ key: p.user_id, cells: [
            <Link key="n" className="link" href={`/staff/tickets?q=${encodeURIComponent(p.name)}`}>{p.name}</Link>, p.position ?? "Management", p.stats.helped, p.stats.solved, p.stats.month, p.stats.open,
          ] }))} />
        <p className="text-sm text-muted">Pick a name to see their tickets. To move a ticket to someone else, open it and use Assign.</p>
      </div>
    );
  }
  const [people, { roles }] = await Promise.all([listTeam(user.id), getOrg()]);
  return (
    <div className="space-y-8">
      <h1 className="!text-2xl">Team</h1>
      <AdminDataTable caption="Staff" empty="Nobody has been added yet." head={["Name", "Position", "Status", "People helped", "Solved", "Open now"]}
        rows={people.map((p) => ({ key: p.user_id, cells: [
          <Link key="n" className="link" href={`/staff/team/${p.user_id}`}>{p.name}</Link>, p.position ?? "Not set",
          <span key="s" className="flex flex-wrap gap-1.5"><StatusBadge tone={p.status === "active" ? "success" : p.status === "left" ? "muted" : "warning"}>{p.status === "active" ? "Active" : p.status === "left" ? "Left" : p.joined ? "Onboarding" : "Invited"}</StatusBadge>{p.to_check > 0 && p.status !== "left" && <StatusBadge tone="accent">Contract to check</StatusBadge>}</span>,
          p.stats.helped, p.stats.solved, p.stats.open,
        ] }))} />
      {discordEnabled() ? (
        <p className="max-w-xl rounded-lg border border-line bg-surface px-4 py-3 text-sm">To add someone, give them their staff role in Discord and send them to <strong className="font-medium">{siteUrl()}/staff</strong>. They show up here after they sign in.</p>
      ) : <section className="max-w-xl space-y-3">
        <h2>Add someone</h2>
        <ActionForm action={addMemberAction} submit="Add to team">
          <Field label="Name" name="name" required maxLength={80} />
          <Field label="Email" name="email" type="email" required />
          <Select name="roleId" label="Position" blank="Choose one" options={roles.filter((r) => r.kind === "role" && r.status === "active").map((r) => [r.id, r.title])} />
        </ActionForm>
      </section>}
    </div>
  );
}
