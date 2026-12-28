"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

export type OrgNode = {
  id: number; slug: string; title: string; parentId: number | null; dept: string; deptSlug: string | null; branch: string | null;
  isArea: boolean; status: string; tone: "success" | "warning" | "neutral" | "muted"; statusLabel: string;
  overview: string; responsibilities: string[]; authority: string; skills: string[]; progression: string;
  classification: string; discord: string; openingSlug: string | null;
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

  // Small screens start with only the top levels open.
  useEffect(() => {
    if (window.matchMedia("(min-width: 64rem)").matches) return;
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
    const el = scroller.current, tree = el?.firstElementChild as HTMLElement | null;
    if (!el || !tree) return;
    // Measure the widest node edge at 100%, then scale down to the container.
    tree.style.zoom = "1";
    const left = tree.getBoundingClientRect().left;
    const widest = Math.max(...[...tree.querySelectorAll(".node-row")].map((n) => n.getBoundingClientRect().right - left));
    const next = Math.max(0.6, Math.min(1, (el.clientWidth - 24) / widest));
    tree.style.zoom = String(next);
    setZoom(next);
    el.scrollLeft = 0;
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
      const border = n.id === sel?.id ? "border-accent bg-[#2a1416]" : relation ? "border-fg/60 bg-surface" : sameDept ? "border-accent/50 bg-surface" : "border-line2 bg-surface";
      return (
        <li key={n.id} role="none">
          <div className="node-row">
            <button type="button" role="treeitem" aria-level={level} aria-selected={n.id === sel?.id} aria-expanded={kids.length ? open : undefined}
              ref={(el) => { if (el) refs.current.set(n.id, el); else refs.current.delete(n.id); }}
              tabIndex={n.id === tabStop ? 0 : -1} onFocus={() => setFocused(n.id)} onKeyDown={(e) => onKey(e, n)} onClick={() => select(n.id)}
              className={`min-w-0 flex-1 rounded-md border px-2.5 py-1.5 text-left cursor-pointer ${border} ${planned ? "border-dashed text-muted" : ""} ${q && matches.includes(n) ? "ring-2 ring-warn" : ""}`}>
              {n.branch && <span className="block font-mono text-[10px] uppercase tracking-wider text-muted">{n.branch}</span>}
              <span className="block text-[13px] font-medium leading-tight">{n.title}</span>
              <span className="flex items-center gap-1 text-[11px] text-muted">
                <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${DOT[n.tone]}`} />
                {relation ?? (n.status === "active" && n.tone !== "success" ? n.dept : n.statusLabel)}
              </span>
            </button>
            {kids.length > 0 && (
              <button type="button" tabIndex={-1} onClick={() => toggle(n.id)} className="w-7 shrink-0 cursor-pointer rounded-md border border-line text-sm text-muted hover:text-fg"
                aria-label={`${open ? "Collapse" : "Expand"} ${n.title}`}>{open ? "−" : "+"}</button>
            )}
          </div>
          {kids.length > 0 && open && <ul role="group">{branch(n.id, level + 1)}</ul>}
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
        <span className="hidden gap-1 lg:flex">
          <button type="button" className="btn" onClick={() => setZoom((z) => Math.max(0.6, z - 0.1))} aria-label="Zoom out">−</button>
          <button type="button" className="btn" onClick={() => setZoom((z) => Math.min(1.4, z + 0.1))} aria-label="Zoom in">+</button>
          <button type="button" className="btn" onClick={fit}>Fit</button>
        </span>
        <button type="button" className="btn lg:ml-auto" aria-pressed={table} onClick={() => setTable(!table)}>{table ? "Show chart" : "Show as table"}</button>
      </div>
      <p role="status" className="sr-only">{q ? `${matches.length} matching roles` : sel ? `${sel.title} selected` : ""}</p>
      {q && !matches.length && <p className="mb-3 text-sm text-muted">No matching roles found.</p>}

      {table ? (
        <div className="overflow-x-auto rounded-md border border-line">
          <table className="table">
            <caption className="sr-only">Organization roles and reporting lines</caption>
            <thead><tr><th scope="col">Role</th><th scope="col">Department</th><th scope="col">Reports to</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {nodes.filter((n) => !dept || n.dept === dept).map((n) => (
                <tr key={n.id}>
                  <th scope="row" className="!text-fg">{n.isArea ? n.title : <Link className="link" href={`/roles/${n.slug}`}>{n.title}</Link>}</th>
                  <td>{n.dept}</td>
                  <td>{n.parentId != null ? byId.get(n.parentId)?.title ?? "—" : "—"}</td>
                  <td>{n.statusLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={scroller} className={`rounded-md border border-line bg-bg2 p-3 lg:overflow-auto ${sel ? "max-lg:mb-[70vh] lg:pr-[23rem]" : ""}`}>
          <ul role="tree" aria-label="Organization chart. Use arrow keys to move and Enter to open a role." className="tree" style={{ zoom }}>{branch(null, 1)}</ul>
        </div>
      )}

      {sel && !table && <Details node={sel} parent={sel.parentId != null ? byId.get(sel.parentId) : undefined} reports={childrenOf.get(sel.id) ?? []} onSelect={reveal} onClose={() => { setSelected(null); refs.current.get(sel.id)?.focus(); }} />}
    </div>
  );
}

function Details({ node, parent, reports, onSelect, onClose }: { node: OrgNode; parent?: OrgNode; reports: OrgNode[]; onSelect: (id: number) => void; onClose: () => void }) {
  const rows: [string, React.ReactNode][] = [
    ["Department", node.deptSlug ? <Link className="link" href={`/departments/${node.deptSlug}`}>{node.dept}</Link> : node.dept],
    ["Reports to", parent ? <button type="button" className="link cursor-pointer" onClick={() => onSelect(parent.id)}>{parent.title}</button> : "Top of the structure"],
    ["Direct reports", reports.length ? <span className="flex flex-wrap gap-x-3">{reports.map((r) => <button key={r.id} type="button" className="link cursor-pointer" onClick={() => onSelect(r.id)}>{r.title}</button>)}</span> : "None"],
    ["Typical authority", node.authority || "Not yet defined"],
    ["Required skills", node.skills.join(", ") || "Not yet defined"],
    ["Progression", node.progression || "Not yet defined"],
    ["Engagement", node.classification],
    ["Official Discord role", node.discord],
    ["Opening status", node.openingSlug ? <Link className="link" href={`/careers/${node.openingSlug}`}>Current opening</Link> : "No current opening"],
  ];
  return (
    <aside aria-label={`${node.title} details`} onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="fixed inset-x-0 bottom-0 z-30 max-h-[70vh] overflow-y-auto border-t border-line2 bg-surface p-5 shadow-2xl lg:inset-x-auto lg:bottom-4 lg:right-4 lg:top-20 lg:max-h-none lg:w-[22rem] lg:rounded-md lg:border">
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
      {!node.isArea && <Link href={`/roles/${node.slug}`} className="btn-primary mt-4 w-full">Open role page</Link>}
    </aside>
  );
}
