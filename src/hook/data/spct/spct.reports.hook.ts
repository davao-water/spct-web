import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import type { IExportRequest, IReportRequest } from "../../../models/data/spct/spct.reports.request";
import { SpctReportsServices } from "../../../services/data/spct/spct.reports.services";

/** Under "spct-staff", so a staff logout drops them. */
export const reportKeys = {
  report: (report: string, p: IReportRequest) => ["spct-staff", "report", report, p] as const,
  print: (report: string, p: IReportRequest, limit: number) => ["spct-staff", "report-print", report, p, limit] as const,
  export: (id: string) => ["spct-staff", "export", id] as const,
};

export const useReport = (report: string | undefined, p: IReportRequest, enabled = true) =>
  useQuery({
    queryKey: reportKeys.report(report ?? "", p),
    queryFn: () => SpctReportsServices.report(report!, p),
    placeholderData: keepPreviousData,
    enabled: enabled && !!report,
  });

/**
 * Every row up to `limit`, a page of 100 at a time, for the print preview. The file export is the
 * way to get them all; a printout this long is already unwieldy.
 */
export const useReportRows = (report: string | undefined, filters: IReportRequest, limit: number, enabled: boolean) =>
  useQuery({
    queryKey: reportKeys.print(report ?? "", filters, limit),
    queryFn: async () => {
      const first = await SpctReportsServices.report(report!, { ...filters, page: 1, pageSize: 100, summary: 0 });
      const items = [...first.items];
      for (let page = 2; items.length < Math.min(first.total, limit); page++) {
        const next = await SpctReportsServices.report(report!, { ...filters, page, pageSize: 100, summary: 0 });
        if (!next.items.length) break;
        items.push(...next.items);
      }
      return { ...first, items: items.slice(0, limit) };
    },
    enabled: enabled && !!report,
    staleTime: 0,
  });

export const useRequestExport = () =>
  useMutation({
    mutationFn: ({ report, body, key }: { report: string; body: IExportRequest; key: string }) =>
      SpctReportsServices.requestExport(report, body, key),
  });

/** Asks every `intervalMs` while the worker is still making the file; stops once it settles. */
export const useExportStatus = (id: string | undefined, intervalMs = 1500) =>
  useQuery({
    queryKey: reportKeys.export(id ?? ""),
    queryFn: () => SpctReportsServices.exportStatus(id!),
    enabled: !!id,
    staleTime: 0,
    refetchIntervalInBackground: true,
    refetchInterval: (q) => (q.state.error || (q.state.data && q.state.data.status !== "queued") ? false : intervalMs),
  });

export const useDownloadExport = () => useMutation({ mutationFn: (id: string) => SpctReportsServices.exportFile(id) });
