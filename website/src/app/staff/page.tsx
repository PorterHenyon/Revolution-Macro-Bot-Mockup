import Link from "next/link";
import { Check } from "lucide-react";
import { ActionForm, Field } from "@/components/ActionForm";
import { DocRow, StatTiles } from "@/components/StaffBits";
import { StatusBadge } from "@/components/ui";
import { detailsAction, guideAction, uploadSignedAction } from "@/app/actions/support";
import { requireMfa } from "@/lib/env";
import { documentsOf, myProfile, myStats } from "@/lib/services/team";
import { hasPermission, requireTeam } from "@/lib/session";

const GUIDE = [
  "Open Tickets and start with the oldest one that needs a reply. Your first reply makes it yours.",
  "If you can't see the cause, press Ask for logs. The person gets a box to attach their log file.",
  "If it's a real bug, press Send to developer and explain how to make it happen. The log and pictures go with it.",
  "Press Mark as solved once they confirm it works. That's what counts towards people helped.",
  "Use private notes for anything the person shouldn't see.",
  "Never ask anyone for a password, login token or payment details, and don't share what's in a ticket outside the team.",
];

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <li className="card flex gap-4">
      <span aria-hidden className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ${done ? "bg-ok text-black" : "border border-line2 text-muted"}`}>{done ? <Check className="h-4 w-4" /> : n}</span>
      <div className="min-w-0 flex-1 space-y-3"><h2 className="!text-base">{title}{done && <span className="sr-only"> (done)</span>}</h2>{children}</div>
    </li>
  );
}
const Guide = () => <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted">{GUIDE.map((g) => <li key={g}>{g}</li>)}</ol>;

export default async function StaffHome() {
  const user = await requireTeam();
  const [profile, stats, docs] = await Promise.all([myProfile(user.id), myStats(user.id), documentsOf(user.id, user.id)]);
  const signed = docs.filter((d) => d.kind === "signed"), toSign = docs.filter((d) => d.kind === "to_sign");
  const documents = docs.length > 0 && <ul className="divide-y divide-line rounded-lg border border-line bg-bg2 text-sm">{docs.map((d) => <DocRow key={d.id} d={d} />)}</ul>;
  const upload = <ActionForm action={uploadSignedAction} submit="Upload signed copy" buttonClass="btn" className="space-y-3" resetOnOk><Field label="Signed contract (PDF or photo)" name="file" type="file" required accept="application/pdf,image/png,image/jpeg,image/webp" /></ActionForm>;

  if (profile?.status === "onboarding") {
    const steps = [!!profile.discord, !!profile.guide_read_at, signed.some((d) => d.status !== "rejected"), ...(requireMfa() ? [user.mfa] : [])];
    const left = steps.filter((x) => !x).length;
    return (
      <div className="max-w-3xl space-y-6">
        <header>
          <h1 className="!text-2xl">Welcome, {profile.name}</h1>
          <p className="mt-1 text-muted">You&apos;re joining as <strong className="text-fg">{profile.position ?? "staff"}</strong>. {left ? `${left} step${left > 1 ? "s" : ""} to go.` : "All done. Your manager will check your contract and let you in."}</p>
        </header>
        <ol className="space-y-3">
          <Step n={1} title="Your details" done={steps[0]}>
            <ActionForm action={detailsAction} submit="Save" buttonClass="btn" className="grid items-end justify-items-start gap-3 *:w-full sm:grid-cols-2 [&>button]:w-auto">
              <Field label="Name people will see" name="name" required maxLength={80} defaultValue={profile.name} />
              <Field label="Discord username" name="discord" required maxLength={60} defaultValue={profile.discord} readOnly={profile.linked} />
            </ActionForm>
          </Step>
          <Step n={2} title="How support works" done={steps[1]}>
            <Guide />
            {!steps[1] && <ActionForm action={guideAction} submit="I've read this" buttonClass="btn" />}
          </Step>
          <Step n={3} title="Your contract" done={steps[2]}>
            <p className="text-sm text-muted">{toSign.length ? "Download it, sign it and upload the signed copy." : "Your manager hasn't added your contract yet."} Only you and staff management can open these files.</p>
            {documents}
            {toSign.length > 0 && !signed.some((d) => d.status === "approved") && upload}
          </Step>
          {requireMfa() && (
            <Step n={4} title="Two-step sign-in" done={user.mfa}>
              <p className="text-sm text-muted">{user.discordOnly ? "Tickets hold other people's logs. Turn on two-factor authentication in your Discord settings, then sign in here again." : "Tickets hold other people's logs, so your account needs an authenticator app."}</p>
              {!user.mfa && !user.discordOnly && <Link className="btn" href="/account/security">Set it up</Link>}
            </Step>
          )}
        </ol>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="!text-2xl">Hi, {user.name}</h1>
          <p className="mt-1 flex items-center gap-2 text-muted">{profile?.position ?? "Management"}{profile && <StatusBadge tone="success">Active</StatusBadge>}</p>
        </div>
        {hasPermission(user, "support.tickets") && <Link className="btn-primary" href="/staff/tickets">Open tickets</Link>}
      </header>
      {requireMfa() && !user.mfa && <p className="rounded-lg border border-warn/60 px-4 py-3 text-sm">Turn on two-step sign-in to open tickets. <Link className="link" href="/account/security">Set it up</Link></p>}
      <StatTiles stats={stats} />
      {profile && (
        <section className="max-w-3xl space-y-3">
          <h2>Your documents</h2>
          {documents || <p className="text-sm text-muted">Nothing here yet.</p>}
          {toSign.length > 0 && <details className="text-sm"><summary className="cursor-pointer text-muted hover:text-fg">Upload a signed copy</summary><div className="mt-3">{upload}</div></details>}
        </section>
      )}
      <details className="card max-w-3xl"><summary className="cursor-pointer font-medium">How support works</summary><div className="mt-3"><Guide /></div></details>
    </div>
  );
}
