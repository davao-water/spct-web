import type { IAuditRequest } from "../../../models/data/spct/spct.audit.request";
import type { IAuditPage } from "../../../models/data/spct/spct.audit.response";
import { spctApi } from "../../../utils/spct.http.utils";

/** The activity log, filtered, sorted and paged on the server. Needs `logs`. */
export const SpctAuditServices = {
  list: (params: IAuditRequest) => spctApi.get<IAuditPage>("/audit", { params }).then((r) => r.data),
};
