import { useDeferredValue, useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import type { IApproveResult } from "../../models/data/spct/spct.comm.response";
import { SpctCommServices } from "../../services/data/spct/spct.comm.services";
import { useCampaignPreview, useCommMutation } from "../data/spct/spct.comm.hook";
import { useWriteKey } from "../common/write.key.hook";
import { AUDIENCE_CHANGED, groupReasons, isConflict } from "../../components/spct/communications/comm.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { formatPht } from "../../utils/spct.merch.utils";
import { deskErrorMessage, isStaleError } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

export interface ICommReviewProps {
  /** The draft to review; the dialog is open while this is set. */
  campaignId?: string;
  /** The draft's send time, if scheduled. */
  sendAt?: string;
  onClose: () => void;
  onApproved?: (result: IApproveResult) => void;
}

/**
 * Review delivery: who the draft reaches right now, who it doesn't and why, and one personalized
 * copy. Approving quotes the review's digest and version back, so exactly what was shown is what
 * gets queued; if the audience moved meanwhile the server refuses and the review is read again.
 */
export const useCommReviewHook = ({ campaignId, sendAt, onClose, onApproved }: ICommReviewProps) => {
  const { token } = useToken();
  const open = !!campaignId;
  const preview = useCampaignPreview(campaignId, open);
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim().toLowerCase());
  const send = useWriteKey();
  const approve = useCommMutation((v: { id: string; digest: string; version: number }) =>
    send(v, (key) => SpctCommServices.approve(v.id, { previewDigest: v.digest }, v.version, key)),
  );

  const p = preview.data?.data;
  const recipients = p?.recipients ?? [];
  // Exclusions first: they are what the reviewer has to look at.
  const listed = recipients
    .filter((r) => !q || `${r.name} ${r.batch} ${r.address ?? ""} ${r.reason ?? "eligible"}`.toLowerCase().includes(q))
    .sort((a, b) => Number(!!b.reason) - Number(!!a.reason));

  const close = () => {
    setNotice(undefined);
    setError(undefined);
    setSearch("");
    onClose();
  };

  const scheduled = !!sendAt && Date.parse(sendAt) > Date.now();

  return {
    themeVars: themeTokenVars(token),
    open,
    isLoading: open && preview.isPending,
    isFetching: preview.isFetching,
    loadError: preview.error ? spctErrorMessage(preview.error, "The review didn't load.") : undefined,
    retry: () => void preview.refetch(),
    eligible: p?.eligible ?? 0,
    excluded: p?.excluded ?? 0,
    total: recipients.length,
    reasons: groupReasons(recipients),
    recipients: listed,
    search,
    setSearch,
    sample: p?.sample,
    when: scheduled ? `${formatPht(sendAt!)} PHT` : "As soon as it’s approved",
    notice,
    error,
    isApproving: approve.isPending,
    canApprove: !!p && p.eligible > 0 && !preview.isFetching && !preview.error,
    approveLabel: p ? `${scheduled ? "Approve and schedule" : "Approve and send"} ${p.eligible} ${p.eligible === 1 ? "copy" : "copies"}` : "Approve",
    close,
    approve: () => {
      const r = preview.data;
      if (!r?.id || r.version === undefined || !p) return;
      setError(undefined);
      approve.mutate(
        { id: r.id, digest: p.digest, version: r.version },
        {
          onSuccess: (res) => {
            const d = res.data;
            void message.success(
              Date.parse(d.sendAt) > Date.now()
                ? `Approved: ${d.queued} ${d.queued === 1 ? "copy" : "copies"} scheduled for ${formatPht(d.sendAt)} PHT.`
                : `Approved: ${d.queued} ${d.queued === 1 ? "copy is" : "copies are"} on the way.`,
            );
            close();
            onApproved?.(d);
          },
          onError: (e) => {
            // Someone registered, changed or edited the draft since this review: never approve blind.
            if (isConflict(e, "audience_changed") || isStaleError(e)) {
              setNotice(AUDIENCE_CHANGED);
              void preview.refetch();
              return;
            }
            setError(deskErrorMessage(e, "Couldn't approve the message. Try again.", "message"));
          },
        },
      );
    },
  };
};
