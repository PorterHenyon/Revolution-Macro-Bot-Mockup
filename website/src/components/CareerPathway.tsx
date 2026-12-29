"use client";
import Link from "next/link";
import { useState } from "react";

export type Stage = { slug: string; title: string; description: string; manager: string | null; status: string; openSlug: string | null }[];

export function CareerPathway({ stages }: { stages: Stage[] }) {
  const [slug, setSlug] = useState<string | null>(null);
  const role = stages.flat().find((r) => r.slug === slug);
  return (
    <div>
      <ol className="flex flex-col items-stretch gap-2 md:flex-row md:items-center">
        {stages.map((stage, i) => (
          <li key={i} className="flex flex-col gap-2 md:flex-row md:items-center">
            {i > 0 && <span aria-hidden className="self-center text-muted"><span className="md:hidden">↓</span><span className="hidden md:inline">→</span></span>}
            <div className="flex flex-col gap-1">
              {stage.length ? stage.map((r) => (
                <button key={r.slug} type="button" aria-pressed={slug === r.slug} onClick={() => setSlug(slug === r.slug ? null : r.slug)}
                  className={`cursor-pointer rounded-md border px-4 py-2 text-sm ${slug === r.slug ? "border-accent bg-[#10213f]" : "border-line2 bg-surface hover:border-fg/50"}`}>{r.title}</button>
              )) : <span className="rounded-md border border-dashed border-line2 px-4 py-2 text-sm text-muted">Department experience</span>}
            </div>
          </li>
        ))}
      </ol>
      {role && (
        <div className="card mt-3 text-sm" aria-live="polite">
          <h3>{role.title}</h3>
          <p className="mt-1 text-muted">{role.description}</p>
          <p className="mt-2 text-muted">Formally reports to: {role.manager ?? "—"} · {role.status}</p>
          <p className="mt-3 flex gap-4"><Link className="link" href={`/staff/organization/roles/${role.slug}`}>View role</Link>{role.openSlug && <Link className="link" href={`/recruitment/${role.openSlug}`}>View opening</Link>}</p>
        </div>
      )}
    </div>
  );
}
