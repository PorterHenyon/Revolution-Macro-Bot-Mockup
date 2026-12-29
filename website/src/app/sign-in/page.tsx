import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/ActionForm";
import { AuthShell } from "@/components/AuthShell";
import { DiscordButton } from "@/components/DiscordButton";
import { signInAction } from "@/app/actions/auth";
import { discordEnabled, isProd, missingDiscord } from "@/lib/env";

export const metadata: Metadata = { title: "Sign In", robots: { index: false } };

const PROBLEMS: Record<string, string> = {
  cancelled: "Discord sign-in was cancelled.",
  failed: "Discord sign-in didn't work. Try again.",
  notmember: "That Discord account isn't in the Revolution Macro server.",
  norole: "That Discord account doesn't have a staff role in the server.",
  removed: "Your staff access was removed. Ask a manager if that's a mistake.",
  taken: "That Discord account is already connected to a different account here.",
  twofactor: "Turn on two-factor authentication in your Discord settings first, then try again.",
};

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string; discord?: string }> }) {
  const { next, discord } = await searchParams;
  const form = (
    <ActionForm action={signInAction} submit="Sign in">
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Email" name="email" type="email" required autoComplete="email" />
      <Field label="Password" name="password" type="password" required autoComplete="current-password" />
      <Field label="Authenticator code" name="code" inputMode="numeric" autoComplete="one-time-code" hint="Only if you have turned on multifactor authentication." />
    </ActionForm>
  );
  return (
    <AuthShell title="Sign in" footer={<><Link className="link" href="/sign-up">Create an account</Link> · <Link className="link" href="/forgot-password">Forgot password</Link></>}>
      {discordEnabled() ? (
        <div className="space-y-5">
          {discord && PROBLEMS[discord] && <p role="alert" className="rounded-md border border-danger px-3 py-2 text-sm">{PROBLEMS[discord]}</p>}
          <div>
            <h2 className="mb-2 !text-base">Staff</h2>
            <DiscordButton />
            <p className="mt-2 text-xs text-muted">We only see your name, your roles in our server and whether two-factor is on.</p>
          </div>
          <details className="border-t border-line pt-4" open={!next?.startsWith("/staff") && !discord}>
            <summary className="mb-3 cursor-pointer font-medium">Applicants: use email</summary>
            {form}
          </details>
        </div>
      ) : (
        <>
          {!isProd() && <p className="mb-4 rounded-md border border-warn/60 px-3 py-2 text-sm">Discord sign-in is off. Still to set: {missingDiscord().join(", ")}. See DEPLOY.md. (Only shown in the preview.)</p>}
          {form}
        </>
      )}
    </AuthShell>
  );
}
