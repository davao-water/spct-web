import { useEffect, useRef, useState } from "react";
import type { IReportFilters } from "../../models/data/spct/spct.reports.request";
import { useDownloadExport, useExportStatus, useRequestExport } from "../data/spct/spct.reports.hook";
import { isSpctError, spctErrorMessage } from "../../utils/spct.error.utils";
import { newIdempotencyKey } from "../../utils/spct.http.utils";
import { formatPhtClock } from "../../utils/spct.merch.utils";
import { EXPORT_TTL_MINUTES, saveTextFile } from "../../utils/spct.reports.utils";

/** After this long without a file, say the worker may be busy, so nobody clicks Export again and again. */
const SLOW_MS = 30_000;

export type ExportView =
  | { kind: "working"; title: string; slow: boolean }
  | { kind: "ready"; title: string; filename?: string; rows?: number; until?: string; downloading: boolean }
  | { kind: "problem"; title: string; message: string; retry: boolean };

interface IJob {
  id: string;
  title: string;
  startedAt: number;
}

/**
 * Export with the current filters: ask the server for the file, wait while the worker renders it,
 * then download it once with the server's filename. Every state (failed, refused, expired) is
 * shown in words; a ready file can be downloaded again until it expires.
 */
export const useReportExportHook = (report: string | undefined, filters: IReportFilters, title: string) => {
  const request = useRequestExport();
  const download = useDownloadExport();
  const [job, setJob] = useState<IJob>();
  const status = useExportStatus(job?.id);
  const saved = useRef<string | undefined>(undefined);

  const fetchFile = (id: string) =>
    download.mutate(id, { onSuccess: (file) => saveTextFile(file.filename, file.content, file.contentType) });

  const state = status.data?.status;
  useEffect(() => {
    // Download once, when the worker reports the file ready; "Download again" is the operator's call.
    if (job && state === "ready" && saved.current !== job.id) {
      saved.current = job.id;
      fetchFile(job.id);
    }
    // fetchFile is rebuilt every render; the job and its state are what decide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job, state]);

  const start = () => {
    if (!report || request.isPending) return;
    download.reset();
    request.mutate(
      { report, body: filters, key: newIdempotencyKey() },
      { onSuccess: (r) => setJob({ id: r.id, title, startedAt: Date.now() }) },
    );
  };

  const view = ((): ExportView | undefined => {
    if (request.isPending) return { kind: "working", title, slow: false };
    if (request.error) return { kind: "problem", title, message: spctErrorMessage(request.error, "The export couldn't be started. Try again."), retry: true };
    if (!job) return undefined;
    const t = job.title;
    if (status.error) return { kind: "problem", title: t, message: spctErrorMessage(status.error, "We couldn't check on the file. Try exporting again."), retry: true };
    const s = status.data;
    if (!s || s.status === "queued") return { kind: "working", title: t, slow: !!s && status.dataUpdatedAt - job.startedAt > SLOW_MS };
    if (s.status === "failed") return { kind: "problem", title: t, message: s.error ?? "The file couldn't be made. Try exporting again.", retry: true };
    if (s.status === "refused") return { kind: "problem", title: t, message: s.error ?? "Your access changed before the file was made, so no file was made.", retry: false };
    if (s.status === "expired") return { kind: "problem", title: t, message: `This file has expired: exports last ${EXPORT_TTL_MINUTES} minutes. Export the report again.`, retry: true };
    if (download.error) {
      const gone = isSpctError(download.error) && download.error.status === 410;
      return {
        kind: "problem",
        title: t,
        message: gone
          ? `This file has expired: exports last ${EXPORT_TTL_MINUTES} minutes. Export the report again.`
          : spctErrorMessage(download.error, "The file didn't download. Try again."),
        retry: true,
      };
    }
    return { kind: "ready", title: t, filename: s.filename, rows: s.rows, until: s.expiresAt ? formatPhtClock(s.expiresAt) : undefined, downloading: download.isPending };
  })();

  return {
    view,
    isBusy: request.isPending || view?.kind === "working",
    start,
    downloadAgain: () => job && fetchFile(job.id),
    dismiss: () => {
      setJob(undefined);
      request.reset();
      download.reset();
    },
  };
};
