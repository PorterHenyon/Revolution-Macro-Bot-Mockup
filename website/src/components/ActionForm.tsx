"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/lib/action";

/** A plain form wired to a server action, with its result announced and the input kept after an error. */
export function ActionForm({ action, submit, children, className = "space-y-4", buttonClass = "btn-primary", resetOnOk = false, onOk }: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  submit: string; children?: React.ReactNode; className?: string; buttonClass?: string; resetOnOk?: boolean; onOk?: () => void;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && resetOnOk) form.current?.reset(); }, [state, resetOnOk]);
  const done = useRef(onOk);
  useEffect(() => { done.current = onOk; });
  useEffect(() => { if (state?.ok) done.current?.(); }, [state]);
  return (
    <form ref={form} className={className}
      onSubmit={(e) => {
        // Submitting by hand stops React from clearing the fields when the server rejects them.
        e.preventDefault();
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => run(data));
      }}>
      {children}
      {state?.error && <p role="alert" className="rounded-md border border-danger px-3 py-2 text-sm"><strong>Error: </strong>{state.error}</p>}
      {state?.ok && <p role="status" className="whitespace-pre-line break-words rounded-md border border-ok/60 px-3 py-2 text-sm">{state.ok}</p>}
      <button type="submit" className={buttonClass} disabled={pending}>{pending ? "Working…" : submit}</button>
    </form>
  );
}

export function Field({ label, name, hint, textarea, rows = 4, ...rest }: {
  label: string; name: string; hint?: string; textarea?: boolean; rows?: number;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">) {
  const id = `f-${name}`;
  const described = hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      {textarea
        ? <textarea id={id} name={name} rows={rows} aria-describedby={described} className="input" required={rest.required} defaultValue={rest.defaultValue as string} />
        : <input id={id} name={name} aria-describedby={described} className="input" {...rest} />}
      {hint && <p id={described} className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
