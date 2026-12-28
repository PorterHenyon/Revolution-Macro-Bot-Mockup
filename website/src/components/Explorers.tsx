"use client";
import { useMemo, useState } from "react";
import { EmptyState, JobListingCard, RoleCard, type Tone } from "./ui";
import type { Listing, Role } from "@/lib/queries";
import { ENGAGEMENT } from "@/lib/labels";

export function FilterBar({ q, onQ, placeholder, selects, onReset }: {
  q: string; onQ: (v: string) => void; placeholder: string; onReset: () => void;
  selects: { label: string; value: string; set: (v: string) => void; options: [string, string][] }[];
}) {
  return (
    <form className="mb-4 flex flex-wrap items-end gap-2" onSubmit={(e) => e.preventDefault()} role="search">
      <label className="w-full sm:w-64"><span className="label">Keyword</span>
        <input type="search" className="input" value={q} onChange={(e) => onQ(e.target.value)} placeholder={placeholder} /></label>
      {selects.map((s) => (
        <label key={s.label} className="w-full sm:w-52"><span className="label">{s.label}</span>
          <select className="input" value={s.value} onChange={(e) => s.set(e.target.value)}>
            <option value="">All</option>
            {s.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select></label>
      ))}
      <button type="button" className="btn" onClick={onReset}>Reset</button>
    </form>
  );
}

export type DirectoryRole = { role: Role; dept: string; status: { label: string; tone: Tone }; tags: string[] };

export function RoleDirectory({ items }: { items: DirectoryRole[] }) {
  const [q, setQ] = useState(""), [dept, setDept] = useState(""), [tag, setTag] = useState("");
  const shown = useMemo(() => items.filter((i) =>
    (!dept || i.dept === dept) && (!tag || i.tags.includes(tag)) &&
    `${i.role.title} ${i.role.description} ${i.dept}`.toLowerCase().includes(q.trim().toLowerCase())), [items, q, dept, tag]);
  return (
    <>
      <FilterBar q={q} onQ={setQ} placeholder="Role title or description" onReset={() => { setQ(""); setDept(""); setTag(""); }} selects={[
        { label: "Department", value: dept, set: setDept, options: [...new Set(items.map((i) => i.dept))].map((d) => [d, d]) },
        { label: "Filter", value: tag, set: setTag, options: ["Leadership", "Technical", "Community-facing", "Entry-level or training", "Paid", "Planned", "Currently open"].map((t) => [t, t]) },
      ]} />
      <p role="status" className="mb-3 text-sm text-muted">{shown.length} of {items.length} roles</p>
      {shown.length ? <div className="grid-cards">{shown.map((i) => <RoleCard key={i.role.id} role={i.role} dept={i.dept} status={i.status} />)}</div>
        : <EmptyState title="No matching roles found." />}
    </>
  );
}

export function ListingExplorer({ listings }: { listings: Listing[] }) {
  const [q, setQ] = useState(""), [dept, setDept] = useState(""), [type, setType] = useState(""), [place, setPlace] = useState(""), [state, setState] = useState("open");
  const places = [...new Set(listings.map((l) => l.location).filter(Boolean))];
  const shown = listings.filter((l) =>
    (!dept || (l.department_name ?? "Executive") === dept) && (!type || l.engagement_type === type) &&
    (!state || (state === "open") === l.accepting) && (!place || (place === "remote" ? l.remote === true : l.location === place)) &&
    `${l.title} ${l.summary} ${l.role_title}`.toLowerCase().includes(q.trim().toLowerCase()));
  const anyOpen = listings.some((l) => l.accepting);
  return (
    <>
      {listings.length > 0 && <FilterBar q={q} onQ={setQ} placeholder="Job title or keyword" onReset={() => { setQ(""); setDept(""); setType(""); setPlace(""); setState("open"); }} selects={[
        { label: "Department", value: dept, set: setDept, options: [...new Set(listings.map((l) => l.department_name ?? "Executive"))].map((d) => [d, d]) },
        { label: "Engagement type", value: type, set: setType, options: Object.entries(ENGAGEMENT) },
        { label: "Remote or location", value: place, set: setPlace, options: [["remote", "Remote"], ...places.map((p): [string, string] => [p, p])] },
        { label: "Status", value: state, set: setState, options: [["open", "Open"], ["closed", "Closed"]] },
      ]} />}
      {!anyOpen && state === "open" && <EmptyState title="No positions are currently open.">You can still explore our departments and learn how to prepare for future opportunities.</EmptyState>}
      {shown.length > 0 ? <div className="space-y-3">{shown.map((l) => <JobListingCard key={l.id} l={l} />)}</div>
        : (anyOpen || state !== "open") && <EmptyState title="No matching positions found." />}
    </>
  );
}
