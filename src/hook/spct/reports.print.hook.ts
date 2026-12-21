import { useState } from "react";
import { theme } from "antd";
import type { IReportFilters } from "../../models/data/spct/spct.reports.request";
import { useReportRows } from "../data/spct/spct.reports.hook";
import { useEventHome, useStaffProfile } from "../data/spct/spct.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { REPORT_ZONE, zonedTime } from "../../utils/spct.reports.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** A printout is for reading on paper; past this many rows the CSV export is the right tool. */
export const PRINT_LIMIT = 500;

/** Print preview: the current report with its filters, read whole (up to the limit) when opened. */
export const useReportPrintHook = (report: string | undefined, filters: IReportFilters) => {
  const { token } = theme.useToken();
  const profile = useStaffProfile();
  const event = useEventHome();
  const [openedAt, setOpenedAt] = useState<Date>();
  const rows = useReportRows(report, { ...filters, page: 1, pageSize: 100 }, PRINT_LIMIT, !!openedAt);
  const meta = rows.data?.report;
  const zone = meta?.zone ?? REPORT_ZONE;

  return {
    open: !!openedAt,
    show: () => setOpenedAt(new Date()),
    close: () => setOpenedAt(undefined),
    print: () => window.print(),
    portalVars: themeTokenVars(token),
    isLoading: rows.isFetching,
    error: rows.error ? spctErrorMessage(rows.error, "The report didn't load for printing.") : undefined,
    meta,
    rows: rows.data?.items ?? [],
    total: rows.data?.total ?? 0,
    limited: (rows.data?.total ?? 0) > PRINT_LIMIT,
    generated: openedAt ? `${zonedTime(openedAt.toISOString(), zone)} ${zone}` : "",
    operator: profile.data?.name,
    eventTitle: event.data?.title,
  };
};
