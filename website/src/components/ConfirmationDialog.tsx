"use client";
import { useRef } from "react";
import { ActionForm } from "./ActionForm";
import type { ActionState } from "@/lib/action";

export function ConfirmationDialog({ trigger, title, description, confirm, action, children, triggerClass = "btn" }: {
  trigger: string; title: string; description: string; confirm: string; triggerClass?: string;
  action: (state: ActionState, form: FormData) => Promise<ActionState>; children?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={triggerClass} onClick={() => ref.current?.showModal()}>{trigger}</button>
      <dialog ref={ref} aria-label={title} className="m-auto w-[min(28rem,calc(100vw-1.5rem))] rounded-md border border-line2 bg-bg2 p-5">
        <h2>{title}</h2>
        <p className="my-3 text-sm text-muted">{description}</p>
        <ActionForm action={action} submit={confirm}>{children}</ActionForm>
        <button type="button" className="btn mt-2" onClick={() => ref.current?.close()}>Cancel</button>
      </dialog>
    </>
  );
}
