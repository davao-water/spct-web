import type { ISpctPage } from "./spct.common.model";

/** One activity-log entry. Details never carry contact details or tokens. */
export interface IAuditEntry {
  id: string;
  /** ISO instant. */
  time: string;
  user: string;
  activity: string;
  record: string;
  reason: string;
}

export type IAuditPage = ISpctPage<IAuditEntry>;
