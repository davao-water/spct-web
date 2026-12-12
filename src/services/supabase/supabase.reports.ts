/**
 * The staff Reports section against Supabase: the admin_report_* and
 * admin_export* functions in supabase/12_admin_reports.sql. Same shapes as
 * the mock (mock.reports.ts).
 */
import type { IExportRequest, IReportRequest } from "../../models/data/report/report.request";
import type {
  IAttendanceReportResponse,
  IExportHistoryItem,
  IExportResponse,
  IPaymentReportResponse,
  IRaffleReportResponse,
  IRegistrationReportResponse,
} from "../../models/data/report/report.response";
import { callRpc, staffClient } from "../../utils/supabase.utils";

const rpc = <T>(fn: string, args?: Record<string, unknown>) => callRpc<T>(staffClient(), fn, args);

const ranged = ({ eventId, from, to }: IReportRequest) => ({ p_event_id: eventId, p_from: from ?? null, p_to: to ?? null });

export const supabaseReportsApi = {
  registrations: (request: IReportRequest) =>
    rpc<IRegistrationReportResponse>("admin_report_registrations", ranged(request)),
  payments: (request: IReportRequest) => rpc<IPaymentReportResponse>("admin_report_payments", ranged(request)),
  attendance: ({ eventId }: IReportRequest) =>
    rpc<IAttendanceReportResponse>("admin_report_attendance", { p_event_id: eventId }),
  raffle: ({ eventId }: IReportRequest) => rpc<IRaffleReportResponse>("admin_report_raffle", { p_event_id: eventId }),
  exportHistory: (eventId: string) => rpc<IExportHistoryItem[]>("admin_export_history", { p_event_id: eventId }),
  runExport: ({ eventId, kind }: IExportRequest) =>
    rpc<IExportResponse>("admin_export", { p_event_id: eventId, p_kind: kind }),
};
