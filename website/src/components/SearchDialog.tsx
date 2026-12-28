"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { search, type SearchItem } from "@/lib/search";

export function SearchDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<SearchItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const results = search(items ?? [], q);

  function open() {
    ref.current?.showModal();
    setFailed(false);
    fetch("/api/search").then((r) => (r.ok ? r.json() : Promise.reject())).then(setItems).catch(() => setFailed(true));
  }

  return (
    <>
      <button type="button" className="btn btn-sm" onClick={open}>Search</button>
      <dialog ref={ref} aria-label="Search the site" className="mx-auto mt-16 w-[min(40rem,calc(100vw-1.5rem))] rounded-md border border-line2 bg-bg2 p-0"
        onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="flex gap-2 border-b border-line p-3">
          <input autoFocus type="search" className="input" placeholder="Roles, departments, listings, FAQs" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="btn btn-sm" onClick={() => ref.current?.close()}>Close</button>
        </div>
        <p role="status" className="px-4 pt-3 text-xs text-muted">
          {failed ? "Search is unavailable right now." : !items ? "Loading…" : !q.trim() ? "Type to search." : results.length ? `${results.length} results` : "No matching results found."}
        </p>
        <ul className="max-h-[55vh] overflow-y-auto p-2">
          {results.map((r) => (
            <li key={r.href + r.title}>
              <Link href={r.href} onClick={() => ref.current?.close()} className="flex items-baseline justify-between gap-3 rounded px-2 py-2 text-sm hover:bg-surface">
                <span>{r.title}</span><span className="badge">{r.type}</span>
              </Link>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
