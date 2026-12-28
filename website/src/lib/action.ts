import { z } from "zod";
import { unstable_rethrow } from "next/navigation";
import { UserError } from "./errors";

export type ActionState = { ok?: string; error?: string } | undefined;

/** Turns expected failures into messages and hides everything else. */
export async function attempt(success: string, fn: () => Promise<unknown>): Promise<ActionState> {
  try {
    await fn();
    return { ok: success };
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof UserError) return { error: err.message };
    if (err instanceof z.ZodError) {
      const i = err.issues[0];
      return { error: `${i.path.length ? `${i.path.join(".").replace(/_/g, " ")}: ` : ""}${i.message}` };
    }
    const code = (err as { code?: string }).code;
    if (code === "23505") return { error: "That slug or entry already exists." };
    if (code === "23514" || code === "P0001") return { error: "That change breaks a data rule (check unpaid/community approval, compensation range, reporting line and listing role)." };
    if (code === "42501") return { error: "You do not have permission to do that." };
    console.error(err);
    return { error: "Something went wrong. Nothing was changed." };
  }
}
