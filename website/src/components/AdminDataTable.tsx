import { EmptyState } from "./ui";

export function AdminDataTable({ caption, head, rows, empty }: { caption: string; head: string[]; rows: { key: string | number; cells: React.ReactNode[] }[]; empty: string }) {
  if (!rows.length) return <EmptyState title={empty} />;
  return (
    <div className="overflow-x-auto rounded-md border border-line">
      <table className="table">
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.key}>{r.cells.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
