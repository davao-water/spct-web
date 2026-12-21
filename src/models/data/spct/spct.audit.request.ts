export type AuditSort = "time" | "user" | "activity" | "record" | "reason";
export type AuditPageSize = 10 | 20 | 50 | 100;

/** GET /audit. Days are Manila days (YYYY-MM-DD), both inclusive. */
export interface IAuditRequest {
  from?: string;
  through?: string;
  q?: string;
  sort?: AuditSort;
  direction?: "asc" | "desc";
  page: number;
  pageSize: AuditPageSize;
}
