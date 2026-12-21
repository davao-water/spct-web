import type { Ctx, Reply } from "../context.ts";
import type { Scope } from "../db.ts";

export interface ApiRequest {
  method: string;
  /** Path after /api/v1, without the query. */
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
}

export interface HandlerResult extends Reply {
  /** Work for after the commit (sending mail): never inside the transaction. */
  after?: Array<() => Promise<unknown>>;
}

export type Handler = (scope: Scope, ctx: Ctx, req: ApiRequest) => Promise<HandlerResult>;

/** {id?, version?, status?, data}, the contract's Result. */
export const result = (data: unknown, extra: { id?: string; version?: number; status?: string } = {}) => ({ ...extra, data });

/** An error body for a reply that must still commit (a failed code attempt counts). */
export const errorReply = (status: number, code: string, message: string): HandlerResult => ({
  status,
  body: { code, message },
});
