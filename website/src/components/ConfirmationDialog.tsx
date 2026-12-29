"use client";
import { useRef, useState } from "react";
import { ActionForm } from "./ActionForm";
import type { ActionState } from "@/lib/action";

export function ConfirmationDialog({ trigger, title, description, confirm, action, children, triggerClass = "btn" }: {
  trigger: string; title: string; description: string; confirm: string; triggerClass?: string;
  action: (state: ActionState, form: FormData) => Promise<ActionState>; children?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [round, setRound] = useState(0); // a fresh form each time it is used
  return (
    <>
      <button type="button" className={triggerClass} onClick={() => ref.current?.showModal()}>{trigger}</button>
      <dialog ref={ref} aria-label={title} className="m-auto w-[min(28rem,calc(100vw-1.5rem))] rounded-md border border-line2 bg-bg2 p-5">
        <h2>{title}</h2>
        <p className="my-3 text-sm text-muted">{description}</p>
        <ActionForm key={round} action={action} submit={confirm} onOk={() => { ref.current?.close(); setRound((n) => n + 1); }}>{children}</ActionForm>
        <button type="button" className="btn mt-2" onClick={() => ref.current?.close()}>Cancel</button>
      </dialog>
    </>
  );
}
