export function Text({ name, label, value, hint, type = "text", required }: { name: string; label: string; value?: string | number | null; hint?: string; type?: string; required?: boolean }) {
  return (
    <label className="block"><span className="label">{label}</span>
      <input className="input" name={name} type={type} defaultValue={value ?? ""} required={required} />
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}</label>
  );
}
export function Area({ name, label, value, rows = 3, hint }: { name: string; label: string; value?: string | string[] | null; rows?: number; hint?: string }) {
  return (
    <label className="block"><span className="label">{label}</span>
      <textarea className="input" name={name} rows={rows} defaultValue={Array.isArray(value) ? value.join("\n") : value ?? ""} />
      {(hint || Array.isArray(value)) && <span className="mt-1 block text-xs text-muted">{hint ?? "One item per line."}</span>}</label>
  );
}
export function Select({ name, label, value, options, blank }: { name: string; label: string; value?: string | number | null; options: [string | number, string][]; blank?: string }) {
  return (
    <label className="block"><span className="label">{label}</span>
      <select className="input" name={name} defaultValue={value ?? ""}>
        {blank !== undefined && <option value="">{blank}</option>}
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select></label>
  );
}
export function Check({ name, label, value }: { name: string; label: string; value?: boolean }) {
  return <label className="flex items-center gap-2 text-sm"><input type="checkbox" name={name} defaultChecked={value} />{label}</label>;
}
export const opts = (values: string[]): [string, string][] => values.map((v) => [v, v.replace(/_/g, " ")]);
