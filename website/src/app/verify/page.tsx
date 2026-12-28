import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { AuthShell } from "@/components/AuthShell";
import { verifyAction } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Confirm Email", robots: { index: false } };

// A button, not an automatic GET, so that mail scanners cannot use up the link.
export default async function Verify({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell title="Confirm your email" footer={<Link className="link" href="/sign-in">Sign in</Link>}>
      <ActionForm action={verifyAction} submit="Confirm email address"><input type="hidden" name="token" value={token ?? ""} /></ActionForm>
    </AuthShell>
  );
}
