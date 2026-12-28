"use client";
import { useState } from "react";

type Point = { label: string; value: number };

/** Single series, so the title names it and there is no legend. */
export function AreaChart({ data, title }: { data: Point[]; title: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 220, L = 32, R = 12, T = 14, B = 26;
  const max = Math.max(4, Math.ceil(Math.max(...data.map((d) => d.value)) / 4) * 4);
  const x = (i: number) => L + (i * (W - L - R)) / (data.length - 1);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(d.value)}`).join("");
  const h = hover == null ? null : data[hover];
  return (
    <figure>
      <figcaption className="mb-2 flex justify-between gap-3 text-sm"><span className="font-semibold">{title}</span>
        <span className="text-muted" aria-hidden>{h ? `Week of ${h.label}: ${h.value}` : "Hover for values"}</span></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${title}: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}
        onPointerLeave={() => setHover(null)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const i = Math.round((((e.clientX - r.left) / r.width) * W - L) / ((W - L - R) / (data.length - 1)));
          setHover(Math.min(data.length - 1, Math.max(0, i)));
        }}>
        {[0, max / 2, max].map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#1d232f" /><text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#a1a1aa">{v}</text></g>
        ))}
        <path d={`${line}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill="#3987e5" opacity="0.14" />
        <path d={line} fill="none" stroke="#3987e5" strokeWidth="2" strokeLinejoin="round" />
        {data.map((d, i) => (i % 2 === (data.length - 1) % 2) && <text key={d.label} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#a1a1aa">{d.label}</text>)}
        {hover != null && <g><line x1={x(hover)} x2={x(hover)} y1={T} y2={y(0)} stroke="#52525b" /><circle cx={x(hover)} cy={y(data[hover].value)} r="4.5" fill="#3987e5" stroke="#101319" strokeWidth="2" /></g>}
      </svg>
      <details className="mt-2 text-xs text-muted"><summary className="cursor-pointer">View as table</summary>
        <table className="table mt-2"><thead><tr><th scope="col">Week of</th><th scope="col">Applications</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d.label}><td>{d.label}</td><td>{d.value}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}

export function Donut({ data, title }: { data: (Point & { color: string })[]; title: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = data.reduce((n, d) => n + d.value, 0);
  const C = 2 * Math.PI * 56;
  const gap = data.filter((d) => d.value).length > 1 ? 2 : 0;
  let offset = 0;
  return (
    <figure>
      <figcaption className="mb-3 text-sm font-semibold">{title}</figcaption>
      <svg viewBox="0 0 140 140" className="mx-auto h-40 w-40" role="img" aria-label={`${title}: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
        <circle cx="70" cy="70" r="56" fill="none" stroke="#27272a" strokeWidth="16" />
        {data.map((d, i) => {
          if (!d.value) return null;
          const len = (d.value / total) * C, at = offset;
          offset += len;
          return <circle key={d.label} cx="70" cy="70" r="56" fill="none" stroke={d.color} strokeWidth={hover === i ? 20 : 16} strokeDasharray={`${len - gap} ${C - len + gap}`} strokeDashoffset={-at} transform="rotate(-90 70 70)"
            onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}><title>{`${d.label}: ${d.value}`}</title></circle>;
        })}
        <text x="70" y="70" textAnchor="middle" fontSize="26" fontWeight="600" fill="#f4f4f5">{hover == null ? total : data[hover].value}</text>
        <text x="70" y="88" textAnchor="middle" fontSize="10" fill="#a1a1aa">{hover == null ? "total" : "selected"}</text>
      </svg>
      <ul className="mt-3 space-y-1.5 text-sm">
        {data.map((d) => <li key={d.label} className="flex items-center gap-2"><span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: d.color }} /><span className="text-muted">{d.label}</span><span className="ml-auto">{d.value}</span></li>)}
      </ul>
    </figure>
  );
}
