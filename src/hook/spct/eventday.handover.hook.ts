import { useState } from "react";
import { message } from "antd";
import { useMutation } from "@tanstack/react-query";
import { useToken } from "../../App";
import type { IOperationCreateRequest } from "../../models/data/spct/spct.eventday.request";
import { SpctEventDayServices } from "../../services/data/spct/spct.eventday.services";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useEventDaySummary } from "./eventday.top.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { shiftSummaryFile, shiftSummaryText } from "../../utils/spct.eventday.utils";
import { downloadText } from "../../utils/spct.merch.utils";
import { deskErrorMessage } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

export interface IShiftNoteForm {
  lead: string;
  note: string;
}

/**
 * Event day · Handover: the shift summary as text, its audited download, and shift notes for the
 * incoming lead. Notes are history: they're added, never edited.
 */
export const useEventDayHandoverHook = () => {
  const { token } = useToken();
  const { can } = useStaffAccess();
  const summary = useEventDaySummary();
  const [noteOpen, setNoteOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const send = useWriteKey();
  const add = useStaffMutation((body: IOperationCreateRequest) => send(body, (key) => SpctEventDayServices.createRecord(body, key)));
  // The download is read again with download=1, so the server records who took the summary away.
  const download = useMutation({ mutationFn: () => SpctEventDayServices.operationsSummary(true) });

  const closeNote = () => {
    setNoteOpen(false);
    setError(undefined);
    setFieldErrors({});
  };

  return {
    themeVars: themeTokenVars(token),
    isFirstLoad: summary.isPending,
    text: summary.data ? shiftSummaryText(summary.data) : "",
    notes: summary.data?.handovers ?? [],
    canWrite: can("operations"),
    isDownloading: download.isPending,
    download: () =>
      download.mutate(undefined, {
        onSuccess: (s) => {
          // Windows line endings, so the file reads well in Notepad too.
          downloadText(shiftSummaryFile(s), shiftSummaryText(s).replace(/\n/g, "\r\n"));
          void message.success("Shift summary downloaded. Keep the file private.");
        },
        onError: (e) => void message.error(spctErrorMessage(e, "Couldn't download the summary. Try again.")),
      }),
    noteOpen,
    openNote: () => setNoteOpen(true),
    closeNote,
    error,
    fieldErrors,
    isSaving: add.isPending,
    saveNote: (v: IShiftNoteForm) => {
      setError(undefined);
      setFieldErrors({});
      add.mutate(
        { kind: "handover", ownerLabel: v.lead.trim(), note: v.note.trim() },
        {
          onSuccess: () => {
            closeNote();
            void message.success(`Shift note added for ${v.lead.trim()}.`);
          },
          onError: (e) => {
            setFieldErrors(spctFieldErrors(e));
            setError(deskErrorMessage(e, "Couldn't add the note. Try again.", "note"));
          },
        },
      );
    },
  };
};
