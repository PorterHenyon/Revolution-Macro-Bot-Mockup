import type { Tx } from "./db";

/** Metadata must never contain note text, message bodies, answers or credentials. */
export async function audit(tx: Tx, actorId: string, action: string, targetType: string, targetId: string | number | null, meta: Record<string, unknown> = {}) {
  await tx.query(
    "insert into audit_log (actor_id, action, target_type, target_id, safe_metadata) values ($1,$2,$3,$4,$5::jsonb)",
    [actorId, action, targetType, targetId == null ? null : String(targetId), JSON.stringify(meta)],
  );
}
