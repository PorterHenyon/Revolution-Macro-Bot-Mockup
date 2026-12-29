"use client";
import { useState } from "react";
import { staffReplyAction } from "@/app/actions/support";
import { ActionForm } from "./ActionForm";
import { FilePicker } from "./FilePicker";

export function TicketReply({ number, canReply }: { number: number; canReply: boolean }) {
  const [note, setNote] = useState(!canReply);
  const tab = (active: boolean) => `cursor-pointer rounded-full px-3 py-1.5 text-sm ${active ? "bg-line2 text-fg" : "text-muted hover:text-fg"}`;
  return (
    <div className={`rounded-xl border bg-surface p-4 ${note ? "border-dashed border-warn/60" : "border-line"}`}>
      {canReply && (
        <div className="mb-3 flex gap-1">
          <button type="button" className={tab(!note)} aria-pressed={!note} onClick={() => setNote(false)}>Reply</button>
          <button type="button" className={tab(note)} aria-pressed={note} onClick={() => setNote(true)}>Private note</button>
        </div>
      )}
      <ActionForm action={staffReplyAction.bind(null, number)} submit={note ? "Save note" : "Send reply"} resetOnOk className="space-y-3">
        <input type="hidden" name="as" value={note ? "note" : "reply"} />
        <label className="sr-only" htmlFor="reply">{note ? "Private note" : "Reply"}</label>
        <textarea id="reply" name="body" rows={4} required className="input" placeholder={note ? "Only staff can see this" : "They'll see this on their ticket page"} />
        <FilePicker />
      </ActionForm>
    </div>
  );
}
