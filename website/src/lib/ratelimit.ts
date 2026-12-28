import { asSystem } from "./db";
import { UserError } from "./errors";
import { sha256 } from "./crypto";

export async function rateLimit(name: string, subject: string, max: number, windowSeconds: number) {
  const key = `${name}:${sha256(subject)}`;
  const [row] = await asSystem((tx) =>
    tx.query<{ count: number }>(
      `insert into rate_limits (key, window_start, count) values ($1, now(), 1)
       on conflict (key) do update set
         count = case when rate_limits.window_start < now() - make_interval(secs => $2) then 1 else rate_limits.count + 1 end,
         window_start = case when rate_limits.window_start < now() - make_interval(secs => $2) then now() else rate_limits.window_start end
       returning count`,
      [key, windowSeconds],
    ));
  if (row.count > max) throw new UserError("Too many attempts. Wait a while and try again.");
}
