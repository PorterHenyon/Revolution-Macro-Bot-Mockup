import { mkdirSync, readFileSync, readdirSync, writeFileSync, unlinkSync } from "node:fs";
import path from "node:path";

export interface Tx {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  exec(sql: string): Promise<void>;
}
interface Driver {
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

const g = globalThis as unknown as { __rmDb?: Promise<Driver> };

/** PGlite allows one process per data directory; refuse to open it twice instead of corrupting it. */
function lock(dir: string) {
  const file = `${dir}.lock`;
  try {
    const pid = Number(readFileSync(file, "utf8"));
    if (pid && pid !== process.pid) {
      process.kill(pid, 0);
      throw new Error(`The local database is in use by process ${pid}. Stop the dev server first (or delete ${file} if that is stale).`);
    }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== "ENOENT" && code !== "ESRCH") throw err;
  }
  writeFileSync(file, String(process.pid));
  process.once("exit", () => { try { unlinkSync(file); } catch {} });
}

/** Cloudflare Workers may not share a connection between requests, so nothing is pooled or cached there. */
export const onWorkers = () => globalThis.navigator?.userAgent === "Cloudflare-Workers";

type PgClient = { query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }> };

async function inTransaction<T>(client: PgClient, fn: (tx: Tx) => Promise<T>) {
  try {
    await client.query("begin");
    const result = await fn({
      query: async <R>(sql: string, params: unknown[] = []) => (await client.query(sql, params)).rows as R[],
      exec: async (sql) => { await client.query(sql); },
    });
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback").catch(() => {}); // the connection may be gone; report the original error
    throw err;
  }
}

async function postgres(url: string): Promise<Driver> {
  const { default: pg } = await import("pg");
  const options = { connectionString: url, ssl: process.env.DATABASE_SSL_NO_VERIFY === "1" ? { rejectUnauthorized: false } : undefined };
  if (onWorkers()) {
    return {
      async transaction(fn) {
        const client = new pg.Client(options);
        let done = false;
        // Closing the socket interrupts its pending read, which is reported as an error. Failed queries still reject.
        client.on("error", (err) => { if (!done) console.error("Database connection error:", err.message); });
        await client.connect();
        try { return await inTransaction(client, fn); } finally { done = true; await client.end(); }
      },
      close: async () => {},
    };
  }
  const pool = new pg.Pool({ ...options, max: 10 });
  // Without a listener, a dropped idle connection would stop the whole server.
  pool.on("error", (err) => console.error("Idle database connection lost:", err.message));
  return {
    async transaction(fn) {
      const client = await pool.connect();
      try { return await inTransaction(client, fn); } finally { client.release(); }
    },
    close: () => pool.end(),
  };
}

async function open(): Promise<Driver> {
  const url = process.env.DATABASE_URL;
  let driver: Driver;
  if (url) {
    // A real database is migrated once per deployment with `npm run db:migrate`, not while serving requests.
    return postgres(url);
  } else {
    if (onWorkers()) throw new Error("DATABASE_URL is not set. Add it as a secret on the Worker.");
    const { PGlite } = await import("@electric-sql/pglite");
    const dir = process.env.PGLITE_DIR || path.join(process.cwd(), ".data", "pg");
    const memory = dir === "memory://";
    if (!memory) {
      mkdirSync(path.dirname(dir), { recursive: true });
      lock(dir);
    }
    const db = new PGlite(memory ? undefined : dir);
    await db.waitReady;
    driver = {
      transaction: (fn) =>
        db.transaction(async (t) =>
          fn({
            query: async <T>(sql: string, params: unknown[] = []) => (await t.query<T>(sql, params)).rows,
            exec: async (sql) => { await t.exec(sql); },
          })) as Promise<never>,
      close: () => db.close(),
    };
  }
  await migrate(driver);
  return driver;
}

async function migrate(driver: Driver) {
  const dir = path.join(process.cwd(), "db", "migrations");
  await driver.transaction(async (tx) => {
    await tx.query("select pg_advisory_xact_lock(727401)");
    await tx.exec("create table if not exists public.careers_migrations (name text primary key, applied_at timestamptz not null default now())");
    await tx.exec("alter table public.careers_migrations enable row level security");
    const done = new Set((await tx.query<{ name: string }>("select name from public.careers_migrations")).map((r) => r.name));
    for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      if (done.has(name)) continue;
      await tx.exec(readFileSync(path.join(dir, name), "utf8"));
      await tx.query("insert into public.careers_migrations (name) values ($1)", [name]);
    }
    await tx.exec("set local search_path = careers, public");
    const { seed } = await import("./seed");
    await seed(tx);
  });
}

function driver(): Promise<Driver> {
  if (onWorkers()) return open();
  g.__rmDb ??= open().catch((err) => {
    g.__rmDb = undefined;
    throw err;
  });
  return g.__rmDb;
}

/** Owner connection, bypasses RLS. Only for authentication, rate limiting and operator scripts. */
export async function asSystem<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return (await driver()).transaction(async (tx) => {
    await tx.exec("set local search_path = careers, public");
    return fn(tx);
  });
}

/** Request-facing connection: row-level security applies for this user (null = anonymous visitor). */
export async function asUser<T>(userId: string | null, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return (await driver()).transaction(async (tx) => {
    await tx.exec("set local search_path = careers, public; set local role app_rt");
    await tx.query("select set_config('app.user_id', $1, true)", [userId ?? ""]);
    return fn(tx);
  });
}

/** Applies new migrations and seeds an empty database. Safe to run repeatedly. */
export async function migrateNow() {
  await migrate(await driver()); // the local database is already migrated on open; this is then a no-op
}

export async function closeDb() {
  if (g.__rmDb) await (await g.__rmDb).close();
  g.__rmDb = undefined;
}
