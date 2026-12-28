import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { authSecret } from "./env";

export const newToken = () => randomBytes(32).toString("base64url");
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

const derive = (pw: string, salt: Buffer) =>
  new Promise<Buffer>((res, rej) =>
    scrypt(pw, salt, 64, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? rej(e) : res(k))));

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString("base64")}:${(await derive(pw, salt)).toString("base64")}`;
}
export async function verifyPassword(pw: string, stored: string) {
  const [, salt, hash] = stored.split(":");
  const expected = Buffer.from(hash, "base64");
  return timingSafeEqual(await derive(pw, Buffer.from(salt, "base64")), expected);
}

const key = () => createHash("sha256").update(authSecret() + ":totp").digest();
export function seal(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64");
}
export function unseal(sealed: string) {
  const buf = Buffer.from(sealed, "base64");
  const d = createDecipheriv("aes-256-gcm", key(), buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
}

// ---- TOTP (RFC 6238, SHA-1, 6 digits, 30s) ----
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function newTotpSecret() {
  return Array.from(randomBytes(32), (b) => B32[b & 31]).join("");
}
function b32decode(s: string) {
  let bits = "";
  for (const ch of s) bits += B32.indexOf(ch).toString(2).padStart(5, "0");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
}
export function totpAt(secret: string, step: number) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", b32decode(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** Returns the matched time step (for replay protection) or null. */
export function matchTotp(secret: string, code: string, now = Date.now()) {
  const step = Math.floor(now / 30_000);
  for (const s of [step - 1, step, step + 1]) if (totpAt(secret, s) === code) return s;
  return null;
}
