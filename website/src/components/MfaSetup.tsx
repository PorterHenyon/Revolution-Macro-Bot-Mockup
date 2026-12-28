"use client";
import { useState } from "react";
import { confirmMfaAction, startMfaAction } from "@/app/actions/applicant";
import { ActionForm, Field } from "./ActionForm";

export function MfaSetup() {
  const [setup, setSetup] = useState<{ secret?: string; uri?: string; error?: string }>({});
  if (!setup.secret)
    return (
      <>
        <button type="button" className="btn-primary" onClick={async () => setSetup(await startMfaAction())}>Set up authenticator app</button>
        {setup.error && <p role="alert" className="text-sm text-accent-hi">{setup.error}</p>}
      </>
    );
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Add this key to your authenticator app, or open the set-up link on the same device. Then enter the 6-digit code.</p>
      <p className="break-all rounded-md border border-line2 bg-bg2 p-3 font-mono text-sm">{setup.secret}</p>
      <a className="link text-sm" href={setup.uri}>Open in authenticator app</a>
      <ActionForm action={confirmMfaAction} submit="Turn on"><Field label="Code" name="code" inputMode="numeric" autoComplete="one-time-code" required /></ActionForm>
    </div>
  );
}
