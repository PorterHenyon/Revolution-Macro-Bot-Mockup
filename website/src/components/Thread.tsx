import { FileText } from "lucide-react";
import { fileSize } from "@/lib/files";
import type { Message } from "@/lib/services/support";
import { When } from "./TicketBits";

/** The conversation. `me` is the side whose messages sit on the right. */
export function Thread({ messages, me, visitor, fileBase }: { messages: Message[]; me: "user" | "staff"; visitor: string; fileBase: string }) {
  return (
    <ol className="space-y-4">
      {messages.map((m) => {
        if (m.kind === "system") return <li key={m.id} className="text-center text-sm text-muted">{m.body} <span className="text-xs">· <When at={m.created_at} /></span></li>;
        const mine = m.kind === me, note = m.kind === "note";
        return (
          <li key={m.id} className={`flex ${mine ? "justify-end" : ""}`}>
            <article className={`max-w-[min(42rem,92%)] rounded-2xl border px-4 py-3 ${note ? "w-full border-dashed border-warn/60" : mine ? "border-accent/60 bg-accent/20" : "border-line bg-surface"}`}>
              <p className="mb-1 text-xs text-muted">
                <strong className="font-medium text-fg">{m.kind === "user" ? visitor : m.author ?? "Support"}</strong>{note && " · private note"}{m.kind === "staff" && me === "user" && " · Support"} · <When at={m.created_at} />
              </p>
              {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
              {m.files.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {m.files.map((f) => (
                    <li key={f.id}>
                      {f.kind === "image"
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <a href={`${fileBase}/${f.id}`} target="_blank" rel="noopener"><img src={`${fileBase}/${f.id}`} alt={`Attached picture: ${f.name}`} loading="lazy" className="max-h-56 rounded-lg border border-line2" /></a>
                        : <a href={`${fileBase}/${f.id}`} download className="flex items-center gap-2 rounded-lg border border-line2 bg-bg2 px-3 py-2 text-sm hover:border-accent-hi"><FileText aria-hidden className="h-4 w-4 text-accent-hi" />{f.name}<span className="text-xs text-muted">{fileSize(f.size)}</span></a>}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </li>
        );
      })}
    </ol>
  );
}
