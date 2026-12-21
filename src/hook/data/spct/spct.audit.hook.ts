import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { IAuditRequest } from "../../../models/data/spct/spct.audit.request";
import { SpctAuditServices } from "../../../services/data/spct/spct.audit.services";

/** Under "spct-staff", so any staff write (which adds to the log) and logout refresh or drop it. */
export const auditKeys = {
  list: (p: IAuditRequest) => ["spct-staff", "audit", p] as const,
};

/** One page of the log; the previous page stays on screen while the next loads. */
export const useAuditLog = (p: IAuditRequest, enabled = true) =>
  useQuery({ queryKey: auditKeys.list(p), queryFn: () => SpctAuditServices.list(p), placeholderData: keepPreviousData, enabled });
