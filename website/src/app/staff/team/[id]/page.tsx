import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Field } from "@/components/ActionForm";
import { Select } from "@/components/AdminFields";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { DocRow, StatTiles } from "@/components/StaffBits";
import { StatusBadge } from "@/components/ui";
import { activateAction, contractAction, inviteAction, letBackInAction, positionAction, removeDocAction, removeMemberAction, reviewAction } from "@/app/actions/support";
import { requireMfa } from "@/lib/env";
import { getOrg } from "@/lib/queries";
import { isDiscordOnly } from "@/lib/services/accounts";
import { getMember } from "@/lib/services/team";
import { requireTeam } from "@/lib/session";

export const metadata: Metadata = { title: "Team Member" };

export default async function Member({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireTeam("staff.manage");
  const [m, { roles }] = await Promise.all([getMember(user.id, (await params).id), getOrg()]);
  if (!m) notFound();
  const { profile: p, documents, stats } = m;
  const approved = documents.some((d) => d.kind === "signed" && d.status === "approved");
  const steps: [string, boolean][] = [
    ["Set up their account", p.joined], ["Added their Discord", !!p.discord], ["Read how support works", !!p.guide_read_at],
    ["Contract added by you", documents.some((d) => d.kind === "to_sign")], ["Signed contract approved", approved], ...(requireMfa() ? [["Two-step sign-in on", p.mfa] as [string, boolean]] : []),
  ];
  return (
    <div className="max-w-4xl space-y-8">
      <header>
        <Link href="/staff/team" className="text-sm text-muted hover:text-fg">← Team</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3"><h1 className="!text-2xl">{p.name}</h1><StatusBadge tone={p.status === "active" ? "success" : p.status === "left" ? "muted" : "warning"}>{p.status === "active" ? "Active" : p.status === "left" ? "Left" : "Onboarding"}</StatusBadge></div>
        <p className="mt-1 text-sm text-muted">{p.position ?? "No position"} {!isDiscordOnly(p.email) && ` · ${p.email}`}{p.discord && ` · Discord: ${p.discord}`}</p>
      </header>
      <StatTiles stats={stats} />
      {p.status === "onboarding" && (
        <section className="card space-y-4">
          <h2>Onboarding</h2>
          <ul className="grid gap-2 text-sm sm:grid-cols-2">{steps.map(([label, done]) => <li key={label} className={done ? "" : "text-muted"}><span aria-hidden className={done ? "text-ok" : ""}>{done ? "✓" : "○"}</span> {label}<span className="sr-only">{done ? " (done)" : " (not done)"}</span></li>)}</ul>
          <div className="flex flex-wrap items-start gap-3">
            <ActionForm action={activateAction.bind(null, p.user_id)} submit="Finish onboarding" />
            {!p.joined && <ActionForm action={inviteAction.bind(null, p.user_id)} submit="Get a new set-up link" buttonClass="btn" />}
          </div>
        </section>
      )}
      <section className="space-y-3">
        <h2>Contracts</h2>
        <p className="text-sm text-muted">Only {p.name} and staff management can open these. Every time someone else opens one, it&apos;s recorded.</p>
        {documents.length > 0 && (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface text-sm">
            {documents.map((d) => (
              <DocRow key={d.id} d={d}>
                {d.kind === "signed" && d.status === "submitted" && <>
                  <ActionForm action={reviewAction.bind(null, d.id, true)} submit="Approve" buttonClass="btn-primary btn-sm" className="contents" />
                  <ActionForm action={reviewAction.bind(null, d.id, false)} submit="Send back" buttonClass="btn btn-sm" className="contents" />
                </>}
                <ConfirmationDialog trigger="Delete" triggerClass="btn btn-sm" title="Delete this document?" description="The file is removed for good." confirm="Delete" action={removeDocAction.bind(null, d.id)} />
              </DocRow>
            ))}
          </ul>
        )}
        <ActionForm action={contractAction.bind(null, p.user_id)} submit="Add document" buttonClass="btn" className="grid max-w-2xl justify-items-start gap-3 *:w-full sm:grid-cols-2 [&>button]:w-auto" resetOnOk>
          <Field label="Title" name="title" required maxLength={120} defaultValue="Contract to sign" />
          <Field label="File (PDF or picture, up to 10 MB)" name="file" type="file" required accept="application/pdf,image/png,image/jpeg,image/webp" />
        </ActionForm>
      </section>
      {p.status === "left" && p.removed_at && p.linked && <ActionForm action={letBackInAction.bind(null, p.user_id)} submit="Let them back in" buttonClass="btn" />}
      {p.status !== "left" && (
        <section className="max-w-sm space-y-3">
          <h2>Manage</h2>
          {p.linked ? <p className="text-sm text-muted">Their position comes from their Discord role. A change in the server shows here after their next sign-in.</p> : <ActionForm action={positionAction.bind(null, p.user_id)} submit="Save" buttonClass="btn"><Select name="roleId" label="Position" value={p.role_id} blank="Choose one" options={roles.filter((r) => r.kind === "role" && r.status === "active").map((r) => [r.id, r.title])} /></ActionForm>}
          {p.user_id !== user.id && <ConfirmationDialog trigger="Remove from team" title={`Remove ${p.name}?`} description="They lose access straight away and their open tickets go back in the queue. Their documents and stats stay." confirm="Remove" action={removeMemberAction.bind(null, p.user_id)} />}
        </section>
      )}
    </div>
  );
}
