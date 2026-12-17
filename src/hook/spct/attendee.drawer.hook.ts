import { useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import type { IAttendeeDetailsResponse } from "../../models/data/spct/spct.staff.response";
import { SpctStaffServices } from "../../services/data/spct/spct.staff.services";
import { useAttendee, useStaffMutation } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** One person's record in a drawer: details, attendance, pass reissue and undoing a check-in. */
export const useAttendeeDrawerHook = (id: string | undefined) => {
  const { token } = useToken();
  const { can } = useStaffAccess();
  const attendee = useAttendee(id);
  const sendReissue = useWriteKey();
  const sendUndo = useWriteKey();
  const [confirmReissue, setConfirmReissue] = useState(false);
  const [undoOpen, setUndoOpen] = useState(false);

  const reissue = useStaffMutation((attendeeId: string) =>
    sendReissue(attendeeId, (key) => SpctStaffServices.reissuePass(attendeeId, key)),
  );
  const undo = useStaffMutation((v: { attendanceId: string; reason: string }) =>
    sendUndo(v, (key) => SpctStaffServices.undoCheckIn(v.attendanceId, v.reason, key)),
  );

  const raw = attendee.data?.data;
  // A batch coordinator gets only the name and batch.
  const details = raw && typeof raw.name !== "string" ? (raw as IAttendeeDetailsResponse) : undefined;
  const summary = raw && typeof raw.name === "string" ? { name: raw.name, batch: raw.batch } : undefined;
  const current = details?.attendance.find((a) => !a.voidedAt);

  return {
    themeVars: themeTokenVars(token),
    isLoading: attendee.isPending && !!id,
    error: attendee.error ? spctErrorMessage(attendee.error, "This record didn't load.") : undefined,
    details,
    summary,
    current,
    canReissue: can("edit") && details?.status === "active",
    canUndo: can("undo") && !!current,
    confirmReissue,
    openReissue: () => setConfirmReissue(true),
    closeReissue: () => setConfirmReissue(false),
    isReissuing: reissue.isPending,
    reissue: () => {
      if (!id) return;
      reissue.mutate(id, {
        onSuccess: () => {
          setConfirmReissue(false);
          void message.success("New pass issued. The old QR no longer works.");
        },
        onError: (error) => void message.error(spctErrorMessage(error, "Couldn't reissue the pass.")),
      });
    },
    undoOpen,
    openUndo: () => setUndoOpen(true),
    closeUndo: () => setUndoOpen(false),
    isUndoing: undo.isPending,
    undo: (reason: string) => {
      if (!current) return;
      undo.mutate(
        { attendanceId: current.id, reason },
        {
          onSuccess: () => {
            setUndoOpen(false);
            void message.success("Check-in undone. They can be checked in again.");
          },
          onError: (error) => void message.error(spctErrorMessage(error, "Couldn't undo the check-in.")),
        },
      );
    },
  };
};
