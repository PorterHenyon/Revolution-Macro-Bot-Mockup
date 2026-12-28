import type { Metadata } from "next";
import { Field } from "@/components/ActionForm";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { MfaSetup } from "@/components/MfaSetup";
import { StatusBadge } from "@/components/ui";
import { deleteAccountAction } from "@/app/actions/applicant";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Account Security" };

export default async function Security({ searchParams }: { searchParams: Promise<{ required?: string }> }) {
  const user = await requireUser("/account/security");
  const { required } = await searchParams;
  return (
    <div className="max-w-xl space-y-8">
      <div><h1 className="!text-2xl">Security</h1><p className="text-sm text-muted">{user.email}</p></div>
      {required && !user.mfa && <p role="alert" className="rounded-md border border-warn px-3 py-2 text-sm">Administration access requires multifactor authentication. Set it up to continue.</p>}
      <section className="space-y-3">
        <h2>Multifactor authentication</h2>
        <StatusBadge tone={user.mfa ? "success" : "warning"}>{user.mfa ? "On" : "Off"}</StatusBadge>
        {!user.mfa && <MfaSetup />}
      </section>
      <section className="space-y-3">
        <h2>Delete account</h2>
        <p className="text-sm text-muted">Removes your account, applications and messages permanently.</p>
        <ConfirmationDialog trigger="Delete my account" title="Delete your account?" description="This cannot be undone." confirm="Delete permanently" action={deleteAccountAction}>
          <Field label="Confirm with your password" name="password" type="password" required autoComplete="current-password" />
        </ConfirmationDialog>
      </section>
    </div>
  );
}
