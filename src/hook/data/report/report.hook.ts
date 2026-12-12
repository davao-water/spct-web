import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { IExportRequest, IReportRequest } from "../../../models/data/report/report.request";
import type { IExportResponse } from "../../../models/data/report/report.response";
import ReportServices from "../../../services/data/report/report.services";

export const reportsQueryKey = ["reports"];

const useReport = <T>(name: string, request: IReportRequest | null, fetch: (request: IReportRequest) => Promise<T>) =>
  useQuery<T>({
    queryKey: [...reportsQueryKey, name, request],
    queryFn: () => fetch(request!),
    enabled: request != null,
    placeholderData: keepPreviousData,
  });

export const useRegistrationReport = (request: IReportRequest | null) =>
  useReport("registrations", request, ReportServices.registrations);

export const usePaymentReport = (request: IReportRequest | null) => useReport("payments", request, ReportServices.payments);

export const useAttendanceReport = (request: IReportRequest | null) =>
  useReport("attendance", request, ReportServices.attendance);

export const useRaffleReport = (request: IReportRequest | null) => useReport("raffle", request, ReportServices.raffle);

export const useExportHistory = (eventId?: string | null) =>
  useQuery({
    queryKey: [...reportsQueryKey, "exports", eventId],
    queryFn: () => ReportServices.exportHistory(eventId!),
    enabled: eventId != null,
  });

/** Runs an export; the history (last exported) changes with it. */
export const useRunExport = () => {
  const queryClient = useQueryClient();
  return useMutation<IExportResponse, unknown, IExportRequest>({
    mutationFn: (request) => ReportServices.runExport(request),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...reportsQueryKey, "exports"] }),
  });
};
