import type { ISpctResult } from "../../../models/data/spct/spct.common.model";
import type { IExportRequest, IReportRequest } from "../../../models/data/spct/spct.reports.request";
import type { ExportState, IExportFile, IExportStatus, IReportPage } from "../../../models/data/spct/spct.reports.response";
import { spctApi, withKey } from "../../../utils/spct.http.utils";

/**
 * Reports and exports. A report runs on the server with the filters and is paged there; an export
 * is rendered by the background worker, so the browser asks for it, waits, then fetches the file.
 */
export const SpctReportsServices = {
  report: (report: string, params: IReportRequest) =>
    spctApi.get<IReportPage>(`/reports/${encodeURIComponent(report)}`, { params }).then((r) => r.data),
  /** Returns the export's id; the file is made outside this request. */
  requestExport: (report: string, body: IExportRequest, key: string) =>
    spctApi
      .post<ISpctResult<{ report: string }>>(`/exports/${encodeURIComponent(report)}`, body, withKey(key))
      .then((r) => ({ id: r.data.id!, status: (r.data.status ?? "queued") as ExportState })),
  exportStatus: (id: string) =>
    spctApi
      .get<ISpctResult<Omit<IExportStatus, "id" | "status">>>(`/exports/${id}`)
      .then((r): IExportStatus => ({ ...r.data.data, id: r.data.id ?? id, status: r.data.status as ExportState })),
  /** The file itself; permission is checked again, and an expired file answers 410. */
  exportFile: (id: string) => spctApi.get<ISpctResult<IExportFile>>(`/exports/${id}/file`).then((r) => r.data.data),
};
