import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/ActionForm";
import { AuthShell } from "@/components/AuthShell";
import { DiscordButton } from "@/components/DiscordButton";
import { signInAction } from "@/app/actions/auth";
import { isProd, missingDiscord } from "@/lib/env";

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
  const missing = missingDiscord();
  const signUp = <p className="mt-4 text-sm text-muted"><Link className="link" href="/sign-up">Create an account</Link> · <Link className="link" href="/forgot-password">Forgot password</Link></p>;
  // A live site without Discord set up only has the email form.
  if (missing.length && isProd()) return <AuthShell title="Sign in">{form}{signUp}</AuthShell>;
  return (
    <AuthShell title="Sign in">
      {discord && PROBLEMS[discord] && <p role="alert" className="mb-4 rounded-md border border-danger px-3 py-2 text-sm">{PROBLEMS[discord]}</p>}
      {missing.length ? (
        <>
          <button type="button" disabled className="btn w-full cursor-not-allowed opacity-60">Sign in with Discord</button>
          <p className="mt-3 rounded-md border border-warn/60 px-3 py-2 text-sm">Not connected to a Discord app yet. Add {missing.join(" and ")} to .env.development.local. (Only shown in the preview.)</p>
        </>
      ) : (
        <>
          <DiscordButton />
          <p className="mt-3 text-sm text-muted">For staff. No password needed: Discord tells us your name, your roles in our server and whether two-factor is on.</p>
        </>
      )}
      <details className="mt-5 border-t border-line pt-4 text-sm">
        <summary className="cursor-pointer text-muted hover:text-fg">Have an account with an email? Sign in here</summary>
        <div className="mt-4">{form}{signUp}</div>
      </details>
    </AuthShell>
  );
}
