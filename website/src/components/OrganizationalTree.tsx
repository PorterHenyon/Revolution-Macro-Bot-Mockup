"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { DeptIcon, deptColor } from "./dept";

export type OrgNode = {
  id: number; slug: string; title: string; parentId: number | null; dept: string; deptSlug: string | null; branch: string | null;
  isArea: boolean; status: string; tone: "success" | "warning" | "neutral" | "muted"; statusLabel: string;
  overview: string; responsibilities: string[]; authority: string; skills: string[]; progression: string;
  classification: string; discord: string; openingSlug: string | null; people: string[];
};

const DOT = { success: "bg-ok", warning: "bg-warn", neutral: "bg-fg", muted: "bg-line2" };

export function OrganizationalTree({ nodes }: { nodes: OrgNode[] }) {
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const childrenOf = useMemo(() => {
    const m = new Map<number | null, OrgNode[]>();
    for (const n of nodes) {
      const parent = n.parentId != null && byId.has(n.parentId) ? n.parentId : null;
      m.set(parent, [...(m.get(parent) ?? []), n]);
    }
    return m;
  }, [nodes, byId]);

  const parents = useMemo(() => nodes.filter((n) => childrenOf.has(n.id)).map((n) => n.id), [nodes, childrenOf]);
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set(parents));
  const [selected, setSelected] = useState<number | null>(null);
  const [focused, setFocused] = useState<number>(() => childrenOf.get(null)?.[0]?.id ?? 0);
  const [query, setQuery] = useState("");
  const [dept, setDept] = useState("");
  const [zoom, setZoom] = useState(1);
  const [table, setTable] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const refs = useRef(new Map<number, HTMLButtonElement>());

  // Desktop starts scaled to fit; small screens start with only the top levels open.
  useEffect(() => {
    if (window.matchMedia("(min-width: 64rem)").matches) { fit(); return; }
    const roots = childrenOf.get(null) ?? [];
    setExpanded(new Set(roots.flatMap((r) => [r.id, ...(childrenOf.get(r.id) ?? []).map((c) => c.id)])));
  }, [childrenOf]);

  const ancestors = (id: number) => {
    const out: number[] = [];
    let p = byId.get(id)?.parentId ?? null;
    while (p != null && byId.has(p)) { out.push(p); p = byId.get(p)!.parentId; }
    return out;
  };

  const inDept = useMemo(() => {
    if (!dept) return null;
    const keep = new Set<number>();
    for (const n of nodes) if (n.dept === dept) [n.id, ...ancestors(n.id)].forEach((i) => keep.add(i));
    return keep;
  }, [dept, nodes]);

  const q = query.trim().toLowerCase();
  const matches = q ? nodes.filter((n) => n.title.toLowerCase().includes(q)) : [];
  const sel = selected != null ? byId.get(selected) : undefined;
  const chain = sel ? new Set(ancestors(sel.id)) : new Set<number>();

  function select(id: number) {
    setSelected(id);
    setFocused(id);
    setExpanded((s) => new Set([...s, ...ancestors(id)]));
  }
  function reveal(id: number) {
    select(id);
    setTable(false);
    requestAnimationFrame(() => refs.current.get(id)?.scrollIntoView({ block: "nearest", inline: "nearest" }));
  }
  const toggle = (id: number) => setExpanded((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  function reset() {
    setExpanded(new Set(parents)); setSelected(null); setQuery(""); setDept(""); setZoom(1);
  }
  function fit() {
    const el = scroller.current, tree = el?.querySelector<HTMLElement>("[role=tree]");
    if (!el || !tree) return;
    tree.style.zoom = "1";
    const next = window.matchMedia("(min-width: 64rem)").matches ? Math.max(0.7, Math.min(1, (el.clientWidth - 56) / tree.offsetWidth)) : 1;
    tree.style.zoom = String(next);
    setZoom(next);
    el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
  }

  // Drag the background to pan, as on a whiteboard.
  function pan(e: React.PointerEvent<HTMLDivElement>) {
    const el = scroller.current;
    if (!el || e.pointerType !== "mouse" || e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    const start = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop };
    const move = (m: PointerEvent) => { el.scrollLeft = start.l - (m.clientX - start.x); el.scrollTop = start.t - (m.clientY - start.y); };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const visibleIds = () => {
    const out: number[] = [];
    const walk = (p: number | null) => {
      for (const n of childrenOf.get(p) ?? []) {
        if (inDept && !inDept.has(n.id)) continue;
        out.push(n.id);
        if (expanded.has(n.id)) walk(n.id);
      }
    };
    walk(null);
    return out;
  };

  function onKey(e: React.KeyboardEvent, node: OrgNode) {
    const ids = visibleIds();
    const i = ids.indexOf(node.id);
    const go = (id?: number) => { if (id != null) { setFocused(id); refs.current.get(id)?.focus(); } };
    const kids = childrenOf.get(node.id) ?? [];
    if (e.key === "ArrowDown") go(ids[i + 1]);
    else if (e.key === "ArrowUp") go(ids[i - 1]);
    else if (e.key === "Home") go(ids[0]);
    else if (e.key === "End") go(ids[ids.length - 1]);
    else if (e.key === "ArrowRight") { if (!kids.length) return; if (!expanded.has(node.id)) toggle(node.id); else go(ids[i + 1]); }
    else if (e.key === "ArrowLeft") { if (kids.length && expanded.has(node.id)) toggle(node.id); else go(node.parentId ?? undefined); }
    else return;
    e.preventDefault();
  }

  const rootIds = childrenOf.get(null) ?? [];
  const tabStop = visibleIds().includes(focused) ? focused : rootIds[0]?.id;

  function branch(parent: number | null, level: number): React.ReactNode {
    const list = (childrenOf.get(parent) ?? []).filter((n) => !inDept || inDept.has(n.id));
    return list.map((n) => {
      const kids = childrenOf.get(n.id) ?? [];
      const open = expanded.has(n.id);
      const relation = !sel ? null : n.id === sel.id ? "Selected" : n.id === sel.parentId ? "Manager" : n.parentId === sel.id ? "Direct report" : chain.has(n.id) ? "In reporting line" : null;
      const sameDept = sel && n.dept === sel.dept;
      const planned = n.status !== "active";
      const ring = n.id === sel?.id ? "border-accent ring-2 ring-accent/60" : relation ? "border-fg/60" : sameDept ? "border-accent/50" : "border-line2";
      const reportCount = kids.length;
      const stacked = kids.length > 0 && kids.every((k) => !childrenOf.has(k.id));
      return (
        <li key={n.id} role="none">
          <div className="node-wrap">
            <button type="button" role="treeitem" aria-level={level} aria-selected={n.id === sel?.id} aria-expanded={kids.length ? open : undefined}
              ref={(el) => { if (el) refs.current.set(n.id, el); else refs.current.delete(n.id); }}
              tabIndex={n.id === tabStop ? 0 : -1} onFocus={() => setFocused(n.id)} onKeyDown={(e) => onKey(e, n)} onClick={() => select(n.id)}
              style={{ borderBottomColor: planned ? undefined : deptColor(n.deptSlug) }}
              className={`flex w-full flex-col justify-between gap-1.5 rounded-xl border border-b-[3px] bg-surface p-2.5 text-left cursor-pointer shadow-lg shadow-black/30 transition-colors hover:bg-[#151a23] lg:h-24 ${ring} ${planned ? "border-dashed text-muted" : ""} ${q && matches.includes(n) ? "ring-2 ring-warn" : ""}`}>
              <span className="flex items-start gap-2">
                <DeptIcon slug={n.deptSlug} size="h-7 w-7" />
                <span className="min-w-0">
                  <span className="line-clamp-2 text-[13px] font-semibold leading-tight">{n.title}</span>
                  <span className={`block truncate text-[11px] ${n.people.length ? "font-medium text-accent-hi" : "text-muted"}`}>{n.people.join(", ") || (n.branch ?? n.dept)}</span>
                </span>
              </span>
              <span className="flex items-center justify-between gap-1 text-[10px] text-muted">
                <span className="flex items-center gap-1 rounded-md bg-bg2 px-1.5 py-0.5">
                  <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${DOT[n.tone]}`} />
                  {relation ?? n.statusLabel.replace(/ (role|of work)$/, "")}
                </span>
                {reportCount > 0 && <span className="rounded-md bg-bg2 px-1.5 py-0.5">{reportCount} report{reportCount > 1 ? "s" : ""}</span>}
              </span>
            </button>
            {kids.length > 0 && (
              /* Mouse shortcut only: the tree item itself announces and toggles this with the arrow keys. */
              <button type="button" tabIndex={-1} aria-hidden onClick={() => toggle(n.id)}
                className="absolute -right-2 top-1/2 z-10 h-5 w-5 -translate-y-1/2 cursor-pointer rounded-full border border-line2 bg-bg text-xs leading-none text-muted hover:text-fg lg:right-auto lg:left-1/2 lg:top-full lg:-translate-x-1/2"
                aria-label={`${open ? "Collapse" : "Expand"} ${n.title}`}>{open ? "−" : "+"}</button>
            )}
          </div>
          {kids.length > 0 && open && <ul role="group" className={stacked ? "stack" : undefined}>{branch(n.id, level + 1)}</ul>}
        </li>
      );
    });
  }

  const depts = [...new Set(nodes.map((n) => n.dept))];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <form className="w-full sm:w-64" onSubmit={(e) => { e.preventDefault(); if (matches[0]) reveal(matches[0].id); }}>
          <label className="label" htmlFor="org-search">Find a role</label>
          <input id="org-search" type="search" className="input" value={query} list="org-roles" placeholder="Press Enter to jump to it"
            onChange={(e) => { setQuery(e.target.value); const m = nodes.find((n) => n.title === e.target.value); if (m) reveal(m.id); }} />
          <datalist id="org-roles">{nodes.map((n) => <option key={n.id} value={n.title} />)}</datalist>
        </form>
        <div className="w-full sm:w-56">
          <label className="label" htmlFor="org-dept">Department</label>
          <select id="org-dept" className="input" value={dept} onChange={(e) => { setDept(e.target.value); if (e.target.value) setExpanded(new Set(parents)); }}>
            <option value="">All departments</option>
            {depts.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <button type="button" className="btn" onClick={() => setExpanded(new Set(parents))}>Expand all</button>
        <button type="button" className="btn" onClick={() => setExpanded(new Set(rootIds.map((r) => r.id)))}>Collapse</button>
        <button type="button" className="btn" onClick={reset}>Reset</button>
        <button type="button" className="btn lg:ml-auto" aria-pressed={table} onClick={() => setTable(!table)}>{table ? "Show chart" : "Show as table"}</button>
      </div>
      <p role="status" className="sr-only">{q ? `${matches.length} matching roles` : sel ? `${sel.title} selected` : ""}</p>
      {q && !matches.length && <p className="mb-3 text-sm text-muted">No matching roles found.</p>}

      {table ? (
        <div className="overflow-x-auto rounded-md border border-line">
          <table className="table">
            <caption className="sr-only">Organization roles and reporting lines</caption>
            <thead><tr><th scope="col">Role</th><th scope="col">Person</th><th scope="col">Department</th><th scope="col">Reports to</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {nodes.filter((n) => !dept || n.dept === dept).map((n) => (
                <tr key={n.id}>
                  <th scope="row" className="!text-fg">{n.isArea ? n.title : <Link className="link" href={`/staff/organization/roles/${n.slug}`}>{n.title}</Link>}</th>
                  <td>{n.people.join(", ") || "—"}</td>
                  <td>{n.dept}</td>
                  <td>{n.parentId != null ? byId.get(n.parentId)?.title ?? "—" : "—"}</td>
                  <td>{n.statusLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-xl border border-line">
          <div ref={scroller} onPointerDown={pan} className={`canvas p-3 lg:h-[min(46rem,78vh)] lg:cursor-grab lg:overflow-auto lg:p-6 lg:active:cursor-grabbing ${sel ? "max-lg:mb-[70vh] lg:pr-[23rem]" : ""}`}>
            <ul role="tree" aria-label="Organization chart. Use arrow keys to move and Enter to open a role." className="tree" style={{ zoom }}>{branch(null, 1)}</ul>
          </div>
          <div className="absolute bottom-3 left-3 hidden items-center gap-1 rounded-lg border border-line2 bg-surface p-1 lg:flex">
            <button type="button" className="btn btn-sm" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(2)))} aria-label="Zoom out">−</button>
            <span className="w-12 text-center text-xs text-muted">{Math.round(zoom * 100)}%</span>
            <button type="button" className="btn btn-sm" onClick={() => setZoom((z) => Math.min(1.4, +(z + 0.1).toFixed(2)))} aria-label="Zoom in">+</button>
            <button type="button" className="btn btn-sm" onClick={fit}>Fit</button>
          </div>
        </div>
      )}

      {sel && !table && <Details node={sel} parent={sel.parentId != null ? byId.get(sel.parentId) : undefined} reports={childrenOf.get(sel.id) ?? []} onSelect={reveal} onClose={() => { setSelected(null); refs.current.get(sel.id)?.focus(); }} />}
    </div>
  );
}

function Details({ node, parent, reports, onSelect, onClose }: { node: OrgNode; parent?: OrgNode; reports: OrgNode[]; onSelect: (id: number) => void; onClose: () => void }) {
  const rows: [string, React.ReactNode][] = [
    ...(node.people.length ? [["Held by", node.people.join(", ")] as [string, React.ReactNode]] : []),
    ["Department", node.deptSlug ? <Link className="link" href={`/staff/organization/departments/${node.deptSlug}`}>{node.dept}</Link> : node.dept],
    ["Reports to", parent ? <button type="button" className="link cursor-pointer" onClick={() => onSelect(parent.id)}>{parent.title}</button> : "Top of the structure"],
    ["Direct reports", reports.length ? <span className="flex flex-wrap gap-x-3">{reports.map((r) => <button key={r.id} type="button" className="link cursor-pointer" onClick={() => onSelect(r.id)}>{r.title}</button>)}</span> : "None"],
    ["Typical authority", node.authority || "Not yet defined"],
    ["Required skills", node.skills.join(", ") || "Not yet defined"],
    ["Progression", node.progression || "Not yet defined"],
    ["Engagement", node.classification],
    ["Official Discord role", node.discord],
    ["Opening status", node.openingSlug ? <Link className="link" href={`/recruitment/${node.openingSlug}`}>Current opening</Link> : "No current opening"],
  ];
  return (
    <aside aria-label={`${node.title} details`} onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="fixed inset-x-0 bottom-0 z-30 max-h-[70vh] overflow-y-auto border-t border-line2 bg-surface p-5 shadow-2xl lg:inset-x-auto lg:bottom-4 lg:right-4 lg:top-20 lg:max-h-none lg:w-[21rem] lg:rounded-xl lg:border">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">{node.statusLabel}</p>
          <h2 className="mt-1">{node.title}</h2>
        </div>
        <button type="button" className="btn btn-sm" onClick={onClose}>Close</button>
      </div>
      <p className="mt-3 text-sm text-muted">{node.overview}</p>
      <h3 className="mt-4 text-sm">Main responsibilities</h3>
      <ul className="prose-list mt-2 text-sm">{node.responsibilities.map((r) => <li key={r}>{r}</li>)}</ul>
      <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
        {rows.map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {!node.isArea && <Link href={`/staff/organization/roles/${node.slug}`} className="btn-primary mt-4 w-full">Open role page</Link>}
    </aside>
  );
}
