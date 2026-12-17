import type { Ctx } from "./context.ts";
import type { Scope } from "./db.ts";

/** Append-only trail. Never put contact details, codes or pass tokens in `details`. */
export async function audit(
  { tx, eventId }: Scope,
  ctx: Ctx,
  entry: {
    staffId?: string | null;
    groupId?: string | null;
    action: string;
    targetType: string;
    targetId?: string | null;
    details?: Record<string, unknown>;
  },
) {
  await tx.query(
    `insert into spct_private.audit_log (event_id, id, staff_id, group_id, action, target_type, target_id, request_id, details)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      eventId,
      crypto.randomUUID(),
      entry.staffId ?? null,
      entry.groupId ?? null,
      entry.action,
      entry.targetType,
      entry.targetId ?? null,
      ctx.requestId,
      JSON.stringify(entry.details ?? {}),
    ],
  );
}
