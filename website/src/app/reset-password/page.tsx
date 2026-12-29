import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/ActionForm";
import { AuthShell } from "@/components/AuthShell";
import { resetAction } from "@/app/actions/auth";

export const metadata: Metadata = { title: "New Password", robots: { index: false } };

export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string; invite?: string }> }) {
  const { token, invite } = await searchParams;
  return (
    <AuthShell title={invite ? "Set up your staff account" : "Choose a new password"} footer={<Link className="link" href={invite ? "/sign-in?next=/staff" : "/sign-in"}>Sign in</Link>}>
      <ActionForm action={resetAction} submit="Set password">
        <input type="hidden" name="token" value={token ?? ""} />
        <Field label="New password" name="password" type="password" required minLength={12} autoComplete="new-password" hint="At least 12 characters." />
      </ActionForm>
    </AuthShell>
  );
}
