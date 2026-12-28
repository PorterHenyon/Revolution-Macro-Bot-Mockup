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

export function ListingExplorer({ listings, departments }: { listings: Listing[]; departments: string[] }) {
  const [q, setQ] = useState(""), [dept, setDept] = useState(""), [type, setType] = useState(""), [place, setPlace] = useState(""), [state, setState] = useState("open");
  const places = [...new Set(listings.map((l) => l.location).filter(Boolean))];
  const nameOf = (l: Listing) => l.department_name ?? "Executive";
  const shown = listings.filter((l) =>
    (!dept || nameOf(l) === dept) && (!type || l.engagement_type === type) &&
    (!state || (state === "open") === l.accepting) && (!place || (place === "remote" ? l.remote === true : l.location === place)) &&
    `${l.title} ${l.summary} ${l.role_title}`.toLowerCase().includes(q.trim().toLowerCase()));
  const anyOpen = listings.some((l) => l.accepting);
  const groups = [...new Set(shown.map(nameOf))];
  const tabs = [...new Set([...departments, ...listings.map(nameOf)])];
  return (
    <div className="space-y-6">
      <div role="group" aria-label="Filter openings by department" className="flex flex-wrap justify-center gap-2">
        {["", ...tabs].map((d) => (
          <button key={d} type="button" aria-pressed={dept === d} onClick={() => setDept(d)}
            className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm transition-colors ${dept === d ? "border-fg bg-fg font-medium text-bg" : "border-line2 text-muted hover:text-fg"}`}>{d || "All"}</button>
        ))}
      </div>
      {listings.length > 0 && <div className="flex justify-center"><FilterBar q={q} onQ={setQ} placeholder="Job title or keyword" onReset={() => { setQ(""); setDept(""); setType(""); setPlace(""); setState("open"); }} selects={[
        { label: "Engagement type", value: type, set: setType, options: Object.entries(ENGAGEMENT) },
        { label: "Remote or location", value: place, set: setPlace, options: [["remote", "Remote"], ...places.map((p): [string, string] => [p, p])] },
        { label: "Status", value: state, set: setState, options: [["open", "Open"], ["closed", "Closed"]] },
      ]} /></div>}
      {!anyOpen && state === "open" && <EmptyState title="No positions are currently open.">You can still explore our departments and learn how to prepare for future opportunities.</EmptyState>}
      {groups.map((g) => (
        <div key={g} className="grid gap-3 lg:grid-cols-[14rem_1fr]">
          <h3 className="!text-lg lg:pt-5">{g}</h3>
          <div className="space-y-3">{shown.filter((l) => nameOf(l) === g).map((l) => <JobListingCard key={l.id} l={l} />)}</div>
        </div>
      ))}
      {!shown.length && (anyOpen || state !== "open") && <EmptyState title="No matching positions found." />}
    </div>
  );
}
