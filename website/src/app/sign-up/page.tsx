import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/ActionForm";
import { AuthShell } from "@/components/AuthShell";
import { signUpAction } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Create Account", robots: { index: false } };

export default function SignUp() {
  return (
    <AuthShell title="Create an applicant account" footer={<><Link className="link" href="/sign-in">Sign in instead</Link></>}>
      <ActionForm action={signUpAction} submit="Create account">
        <Field label="Name" name="name" required autoComplete="name" />
        <Field label="Email" name="email" type="email" required autoComplete="email" />
        <Field label="Password" name="password" type="password" required minLength={12} autoComplete="new-password" hint="At least 12 characters." />
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" />
        <p className="text-xs text-muted">See the <Link className="link" href="/applicant-privacy">Applicant Privacy Notice</Link>.</p>
      </ActionForm>
    </AuthShell>
  );
}
