import { useEffect, useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import type { IContentEntry } from "../../models/data/spct/spct.content.response";
import { SpctContentServices } from "../../services/data/spct/spct.content.services";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { spctFieldErrors } from "../../utils/spct.error.utils";
import { deskErrorMessage, isStaleError, staleMessage } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** Takes an entry off the website at once, with the reason for the audit log. Every revision stays. */
export const useArchiveContentHook = (entry: IContentEntry | undefined, onClose: () => void) => {
  const { token } = useToken();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const send = useWriteKey();
  const archive = useStaffMutation((v: { id: string; version: number; reason: string }) =>
    send(v, (key) => SpctContentServices.archive(v.id, { reason: v.reason }, v.version, key)),
  );

  useEffect(() => {
    setReason("");
    setError(undefined);
  }, [entry?.id]);

  const close = () => {
    setError(undefined);
    onClose();
  };

  return {
    themeVars: themeTokenVars(token),
    open: !!entry,
    title: entry?.title ?? "",
    reason,
    setReason: (v: string) => {
      setReason(v);
      setError(undefined);
    },
    error,
    isSaving: archive.isPending,
    close,
    submit: () => {
      if (!entry) return;
      if (!reason.trim()) {
        setError("Enter a reason.");
        return;
      }
      archive.mutate(
        { id: entry.id, version: entry.version, reason: reason.trim() },
        {
          onSuccess: () => {
            close();
            void message.success(`${entry.title} is archived and off the website.`);
          },
          onError: (e) => {
            if (isStaleError(e)) {
              close();
              void message.warning(staleMessage("entry"));
              return;
            }
            setError(spctFieldErrors(e).reason ?? deskErrorMessage(e, "Couldn't archive the entry. Try again.", "entry"));
          },
        },
      );
    },
  };
};
