import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/ActionForm";
import { AuthShell } from "@/components/AuthShell";
import { signInAction } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Sign In", robots: { index: false } };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <AuthShell title="Sign in" footer={<><Link className="link" href="/sign-up">Create an account</Link> · <Link className="link" href="/forgot-password">Forgot password</Link></>}>
      <ActionForm action={signInAction} submit="Sign in">
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label="Email" name="email" type="email" required autoComplete="email" />
        <Field label="Password" name="password" type="password" required autoComplete="current-password" />
        <Field label="Authenticator code" name="code" inputMode="numeric" autoComplete="one-time-code" hint="Only if you have turned on multifactor authentication." />
      </ActionForm>
    </AuthShell>
  );
}
