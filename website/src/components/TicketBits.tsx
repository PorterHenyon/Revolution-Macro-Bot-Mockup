"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Shown in the reader's own time zone. */
export function When({ at }: { at: Date | string }) {
  const [text, setText] = useState("");
  const iso = new Date(at).toISOString();
  useEffect(() => setText(new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso))), [iso]);
  return <time dateTime={iso}>{text || iso.slice(0, 10)}</time>;
}

/** Picks up new replies without a page reload. Pauses while the tab is hidden. */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) router.refresh(); }, seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}

export function CopyButton({ text, label = "Copy link" }: { text?: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-sm" onClick={async () => { await navigator.clipboard.writeText(text ?? location.origin + location.pathname); setDone(true); setTimeout(() => setDone(false), 2000); }}>
      <span aria-live="polite">{done ? "Copied" : label}</span>
    </button>
  );
}

const KEY = "rm-tickets";
type Saved = { n: number; s: string; t: string };
const load = (): Saved[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };

/** Remembers tickets on this device so the link is not the only way back. */
export function RememberTicket({ number, subject, token }: { number: number; subject: string; token: string }) {
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify([{ n: number, s: subject, t: token }, ...load().filter((x) => x.t !== token)].slice(0, 10))); } catch {}
  }, [number, subject, token]);
  return null;
}
export function MyTickets() {
  const [list, setList] = useState<Saved[]>([]);
  useEffect(() => setList(load()), []);
  if (!list.length) return null;
  return (
    <section className="mb-8">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="!text-base">Your tickets on this device</h2>
        <button type="button" className="link cursor-pointer text-xs text-muted" onClick={() => { localStorage.removeItem(KEY); setList([]); }}>Forget them</button>
      </div>
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {list.map((t) => <li key={t.t}><Link href={`/support/t/${t.t}`} className="flex gap-3 px-4 py-3 text-sm hover:text-accent-hi"><span className="text-muted">#{t.n}</span><span className="truncate">{t.s}</span></Link></li>)}
      </ul>
    </section>
  );
}
