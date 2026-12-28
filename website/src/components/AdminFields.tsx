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
export function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <legend className="sr-only">{title}</legend>
      <div aria-hidden className="border-b border-line pb-3"><p className="font-semibold">{title}</p>{hint && <p className="text-xs text-muted">{hint}</p>}</div>
      {children}
    </fieldset>
  );
}
export function Switch({ name, label, hint, value }: { name: string; label: string; hint?: string; value?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-line bg-bg2 px-3 py-2.5 text-sm">
      <span>{label}{hint && <span className="block text-xs text-muted">{hint}</span>}</span>
      <input type="checkbox" role="switch" name={name} defaultChecked={value} className="peer sr-only" />
      <span aria-hidden className="relative h-5 w-9 shrink-0 rounded-full bg-line2 after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-fg after:transition-transform peer-checked:bg-accent peer-checked:after:translate-x-4 peer-focus-visible:outline-2 peer-focus-visible:outline-accent-hi" />
    </label>
  );
}
export const opts = (values: string[]): [string, string][] => values.map((v) => [v, v.replace(/_/g, " ")]);
