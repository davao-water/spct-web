import type { Ctx } from "./context.ts";
import { ApiError } from "./errors.ts";

/** If-Match against the record's version: missing → 428, different → 412. A weak or quoted tag is accepted. */
export function checkVersion(ctx: Ctx, current: number) {
  if (ctx.ifMatch === undefined) throw new ApiError(428, "if_match_required", "Reload the record and try again.");
  const seen = Number(ctx.ifMatch.replace(/^W\//, "").replace(/"/g, "").trim());
  if (seen !== current) throw new ApiError(412, "stale", "This record changed since you opened it. Reload and try again.");
}
