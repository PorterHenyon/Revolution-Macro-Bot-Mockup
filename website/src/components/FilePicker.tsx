"use client";
import { ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const MAX = 5, MB = 1024 * 1024;

/** Choose, drop or paste files. They are sent with the form it sits in. */
export function FilePicker({ label = "Add pictures or a log", highlight }: { label?: string; highlight?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<{ file: File; url: string | null }[]>([]);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const current = useRef(files);
  current.current = files;

  function set(next: { file: File; url: string | null }[]) {
    const data = new DataTransfer();
    next.forEach((f) => data.items.add(f.file));
    input.current!.files = data.files;
    setFiles(next);
  }
  function add(list: Iterable<File>) {
    const incoming = [...list];
    if (!incoming.length) return;
    const big = incoming.find((f) => f.size > 5 * MB);
    const room = MAX - current.current.length;
    setError(big ? `${big.name} is over 5 MB.` : incoming.length > room ? `Up to ${MAX} files at a time.` : "");
    const ok = incoming.filter((f) => f.size <= 5 * MB).slice(0, room);
    set([...current.current, ...ok.map((file) => ({ file, url: file.type.startsWith("image/") ? URL.createObjectURL(file) : null }))]);
  }
  function remove(i: number) {
    const gone = current.current[i];
    if (gone.url) URL.revokeObjectURL(gone.url);
    set(current.current.filter((_, n) => n !== i));
  }

  useEffect(() => {
    const form = input.current!.form!;
    const paste = (e: ClipboardEvent) => { if (e.clipboardData?.files.length) { e.preventDefault(); add(e.clipboardData.files); } };
    const reset = () => { current.current.forEach((f) => f.url && URL.revokeObjectURL(f.url)); setFiles([]); setError(""); };
    form.addEventListener("paste", paste);
    form.addEventListener("reset", reset);
    return () => { form.removeEventListener("paste", paste); form.removeEventListener("reset", reset); };
  }, []);

  return (
    <div>
      <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        className={`flex cursor-pointer items-center gap-3 rounded-lg border border-dashed px-3 py-3 text-sm transition-colors hover:border-accent-hi focus-within:outline-2 focus-within:outline-accent-hi ${over || highlight ? "border-accent-hi bg-accent/15" : "border-line2 bg-bg2"}`}>
        <ImagePlus aria-hidden className="h-5 w-5 shrink-0 text-accent-hi" />
        <span>{label}<span className="block text-xs text-muted">Click, drop or paste. Pictures, .txt or .log, up to 5 MB each.</span></span>
        <input ref={input} type="file" name="files" multiple accept="image/png,image/jpeg,image/gif,image/webp,.txt,.log,.json,.ini,.cfg,.csv" className="sr-only"
          onChange={(e) => { const chosen = [...(e.target.files ?? [])]; add(chosen); if (!chosen.length) set(current.current); }} />
      </label>
      {error && <p role="alert" className="mt-1 text-sm text-danger">{error}</p>}
      {files.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {files.map((f, i) => (
            <li key={`${f.file.name}-${i}`} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {f.url ? <img src={f.url} alt={f.file.name} className="h-20 w-20 rounded-lg border border-line2 object-cover" />
                : <span className="flex h-20 w-32 items-center break-all rounded-lg border border-line2 bg-bg2 p-2 text-xs">{f.file.name.slice(0, 50)}</span>}
              <button type="button" onClick={() => remove(i)} aria-label={`Remove ${f.file.name}`} className="absolute -right-2 -top-2 cursor-pointer rounded-full border border-line2 bg-bg p-1 hover:bg-surface"><X aria-hidden className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
