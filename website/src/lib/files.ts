import { UserError } from "./errors";

const MB = 1024 * 1024;
export const LIMITS = { files: 5, image: 5 * MB, log: 5 * MB, document: 10 * MB, total: 20 * MB };

export type Upload = { kind: "image" | "log" | "document"; name: string; mime: string; size: number; data: Uint8Array };

const starts = (b: Uint8Array, sig: number[], at = 0) => sig.every((x, i) => b[at + i] === x);

/** The type comes from the bytes, never from the name or what the browser claims. */
export function sniff(b: Uint8Array): string | null {
  if (starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts(b, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts(b, [0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (starts(b, [0x52, 0x49, 0x46, 0x46]) && starts(b, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  if (starts(b, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  return null;
}

/** Same rules as the Discord bot: usernames, tokens, keys, emails and IP addresses never reach storage. */
const MASKS: [RegExp, string][] = [
  [/([A-Z]:[\\/]+Users[\\/]+)[^\\/\r\n"'<>|:]+/gi, "$1<user>"],
  [/(\/home\/|\/Users\/)[^/\s"'<>|]+/g, "$1<user>"],
  [/[A-Za-z0-9_-]{23,28}\.[A-Za-z0-9_-]{6,7}\.[A-Za-z0-9_-]{27,}/g, "<discord-token>"],
  [/\b(sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{30,}|gh[pousr]_[A-Za-z0-9]{30,})/g, "<api-key>"],
  [/\b(token|password|passwd|secret|api[_-]?key)\b(\s*[=:]\s*)\S+/gi, "$1$2<redacted>"],
  [/https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/webhooks\/\S+/gi, "<webhook>"],
  [/[\w.+-]{1,64}@[\w-]{1,63}\.[\w.-]{1,190}/g, "<email>"],
  [/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "<ip>"],
];
export const mask = (text: string) => MASKS.reduce((t, [re, to]) => t.replace(re, to), text);

const cleanName = (name: string) => name.replace(/[^\w.\- ()]+/g, "_").slice(-100) || "file";

function decode(b: Uint8Array) {
  if (starts(b, [0xff, 0xfe])) return new TextDecoder("utf-16le").decode(b);
  if (b.includes(0)) throw new UserError("That log is not a text file. Attach the .txt or .log file itself, not a zip.");
  return new TextDecoder().decode(b);
}

const chosen = (form: FormData, field: string) => form.getAll(field).filter((f): f is File => f instanceof File && f.size > 0);

/** Pictures and text logs for a ticket. Log text is masked here, before anything is stored. */
export async function readAttachments(form: FormData, field = "files"): Promise<Upload[]> {
  const files = chosen(form, field);
  if (files.length > LIMITS.files) throw new UserError(`Attach up to ${LIMITS.files} files at a time.`);
  if (files.reduce((n, f) => n + f.size, 0) > LIMITS.total) throw new UserError("Those files are over 20 MB together. Send them in separate messages.");
  return Promise.all(files.map(async (f) => {
    if (f.size > LIMITS.image) throw new UserError(`${f.name} is over 5 MB.`);
    const bytes = new Uint8Array(await f.arrayBuffer());
    const type = sniff(bytes);
    if (type?.startsWith("image/")) return { kind: "image" as const, name: cleanName(f.name), mime: type, size: bytes.length, data: bytes };
    if (type || !/\.(txt|log|json|ini|cfg|csv)$/i.test(f.name)) throw new UserError(`${f.name} can't be attached. Use a picture (PNG, JPG, GIF, WebP) or a log file (.txt, .log).`);
    const data = new TextEncoder().encode(mask(decode(bytes)));
    return { kind: "log" as const, name: cleanName(f.name), mime: "text/plain; charset=utf-8", size: data.length, data };
  }));
}

/** One contract: a PDF, or a photo or scan of the signed page. */
export async function readDocument(form: FormData, field = "file"): Promise<Upload> {
  const [f] = chosen(form, field);
  if (!f) throw new UserError("Choose a file first.");
  if (f.size > LIMITS.document) throw new UserError("That file is over 10 MB.");
  const data = new Uint8Array(await f.arrayBuffer());
  const mime = sniff(data);
  if (!mime || mime === "image/gif") throw new UserError("Contracts must be a PDF, PNG, JPG or WebP.");
  return { kind: "document", name: cleanName(f.name), mime, size: data.length, data };
}

/** Pictures open in place; everything else downloads. Nothing in an uploaded file can run as part of this site. */
export function fileResponse(file: { name: string; mime: string; data: Uint8Array } | null) {
  if (!file) return new Response("Not found", { status: 404 });
  const inline = file.mime.startsWith("image/");
  return new Response(new Uint8Array(file.data), { headers: {
    "Content-Type": file.mime, "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${cleanName(file.name)}"`,
    "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": "private, no-store",
  } });
}
export const fileSize = (n: number) => (n >= MB ? `${(n / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
