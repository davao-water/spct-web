import { useState } from "react";
import { message } from "antd";
import { useNavigate } from "react-router";
import { useToken } from "../../App";
import type { CampaignStatus, ICampaignRow } from "../../models/data/spct/spct.comm.response";
import { commComposePath, commDeliveriesPath } from "../../routes/common/main.route";
import { SpctCommServices } from "../../services/data/spct/spct.comm.services";
import { useCampaign, useCommMutation } from "../data/spct/spct.comm.hook";
import { useWriteKey } from "../common/write.key.hook";
import { ALREADY_SENT, audienceText, countsText, isConflict, KIND_LABEL } from "../../components/spct/communications/comm.utils";
import { spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { formatPht } from "../../utils/spct.merch.utils";
import { deskErrorMessage, isStaleError, staleMessage } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** "16 May 2027, 3:00 PM PHT · Ana" — when, and by whom when known. */
const stamp = (at: string | undefined, by: string | undefined) => `${at ? `${formatPht(at)} PHT` : "—"}${by ? ` · ${by}` : ""}`;

/**
 * One message: its wording and facts from the server, and what can still be done with it. A draft
 * can be edited, reviewed or discarded; a scheduled or sending one can be cancelled (copies not yet
 * handed to the mail service stop; those already sent stay sent). Both need a reason and the
 * message's version.
 */
export const useCommMessageHook = (row: ICampaignRow | undefined, onClose: () => void) => {
  const { token } = useToken();
  const navigate = useNavigate();
  const detail = useCampaign(row?.id);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [reviewing, setReviewing] = useState(false);
  const send = useWriteKey();
  const cancel = useCommMutation((v: { id: string; version: number; reason: string }) =>
    send(v, (key) => SpctCommServices.cancel(v.id, { reason: v.reason }, v.version, key)),
  );

  const r = detail.data?.id === row?.id ? detail.data : undefined;
  const d = r?.data;
  const status = (r?.status ?? row?.status) as CampaignStatus | undefined;

  const reset = () => {
    setCancelling(false);
    setReason("");
    setReasonError(undefined);
    setError(undefined);
    setNotice(undefined);
    setReviewing(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const facts = row
    ? [
        { label: "Template", value: (d?.kind ?? row.kind) ? KIND_LABEL[(d?.kind ?? row.kind)!] : "Custom message" },
        { label: "Audience", value: audienceText(d?.audience ?? row.audience) },
        { label: "QR pass", value: (d?.attachPass ?? row.attachPass) ? "Attached" : "Not attached" },
        {
          label: status === "draft" ? "Send" : "Sends",
          value: (d?.sendAt ?? row.sendAt) ? `${formatPht((d?.sendAt ?? row.sendAt)!)} PHT` : "As soon as it’s approved",
        },
        { label: "Drafted", value: stamp(d?.createdAt ?? row.createdAt, d?.createdBy ?? row.createdBy) },
        ...((d?.approvedAt ?? row.approvedAt) ? [{ label: "Approved", value: stamp(d?.approvedAt ?? row.approvedAt, d?.approvedBy ?? row.approvedBy) }] : []),
        ...(status !== "draft" ? [{ label: "Copies", value: countsText(d?.counts ?? row.counts) }] : []),
        ...((d?.cancelReason ?? row.cancelReason)
          ? [{ label: "Cancelled", value: `${stamp(d?.cancelledAt ?? row.cancelledAt, d?.cancelledBy)} · ${d?.cancelReason ?? row.cancelReason}` }]
          : []),
      ]
    : [];

  return {
    themeVars: themeTokenVars(token),
    open: !!row,
    close,
    subject: d?.subject ?? row?.subject ?? "",
    body: d?.body,
    pass: d?.attachPass ?? false,
    status,
    facts,
    isLoading: !!row && !r && !detail.error,
    loadError: detail.error ? spctErrorMessage(detail.error, "This message didn't load.") : undefined,
    retry: () => void detail.refetch(),
    isDraft: status === "draft",
    canCancel: status === "scheduled" || status === "sending",
    isSent: status === "sent" || status === "sending" || (status === "cancelled" && !!row?.approvedAt),
    cancelling,
    startCancel: () => {
      setCancelling(true);
      setError(undefined);
    },
    stopCancel: () => {
      setCancelling(false);
      setReasonError(undefined);
    },
    reason,
    setReason: (v: string) => {
      setReason(v);
      if (v.trim()) setReasonError(undefined);
    },
    reasonError,
    error,
    notice,
    isCancelling: cancel.isPending,
    confirmCancel: () => {
      if (!r?.id || r.version === undefined) return;
      if (!reason.trim()) {
        setReasonError("Enter a reason. It goes in the activity log.");
        return;
      }
      setError(undefined);
      const draft = status === "draft";
      cancel.mutate(
        { id: r.id, version: r.version, reason: reason.trim() },
        {
          onSuccess: (res) => {
            const stopped = res.data.stopped;
            void message.success(draft ? "Draft discarded." : `Message cancelled: ${stopped} ${stopped === 1 ? "copy" : "copies"} stopped.`);
            close();
          },
          onError: (e) => {
            if (isStaleError(e)) {
              setNotice(staleMessage("message"));
              setCancelling(false);
              void detail.refetch();
              return;
            }
            if (isConflict(e, "already_sent")) {
              setError(ALREADY_SENT);
              setCancelling(false);
              void detail.refetch();
              return;
            }
            const field = spctFieldErrors(e).reason;
            if (field) setReasonError(field);
            else setError(deskErrorMessage(e, "Couldn't cancel the message. Try again.", "message"));
          },
        },
      );
    },
    edit: () => {
      if (!row) return;
      close();
      navigate(`${commComposePath}?id=${row.id}`);
    },
    deliveries: () => {
      if (!row) return;
      close();
      navigate(`${commDeliveriesPath}?campaign=${row.id}`);
    },
    review: reviewing && row ? { campaignId: row.id, sendAt: d?.sendAt ?? row.sendAt } : undefined,
    startReview: () => setReviewing(true),
    closeReview: () => setReviewing(false),
    onApproved: close,
  };
};
