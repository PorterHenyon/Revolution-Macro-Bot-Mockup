import type { Metadata } from "next";
import { ActionForm, Field } from "@/components/ActionForm";
import { AuthShell } from "@/components/AuthShell";
import { forgotAction } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Reset Password", robots: { index: false } };

export default function Forgot() {
  return (
    <AuthShell title="Reset your password">
      <ActionForm action={forgotAction} submit="Send reset link"><Field label="Email" name="email" type="email" required autoComplete="email" /></ActionForm>
    </AuthShell>
  );
}
