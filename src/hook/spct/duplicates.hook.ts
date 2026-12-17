import { useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import type { IDuplicateRow } from "../../models/data/spct/spct.staff.response";
import { SpctStaffServices } from "../../services/data/spct/spct.staff.services";
import { useDuplicates, useStaffMutation } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** Registrations · Duplicates: pairs that look like the same person, waiting for a decision. */
export const useDuplicatesHook = () => {
  const { token } = useToken();
  const { can } = useStaffAccess();
  const list = useDuplicates();
  const send = useWriteKey();
  const [deciding, setDeciding] = useState<IDuplicateRow>();

  const resolve = useStaffMutation((v: { id: string; reason: string }) => {
    const body = { decision: "distinct" as const, reason: v.reason };
    return send({ id: v.id, ...body }, (key) => SpctStaffServices.resolveDuplicate(v.id, body, key));
  });

  return {
    themeVars: themeTokenVars(token),
    rows: list.data?.items ?? [],
    isLoading: list.isPending,
    error: list.error ? spctErrorMessage(list.error, "The duplicates didn't load.") : undefined,
    refetch: () => void list.refetch(),
    canDecide: can("edit"),
    deciding,
    openDistinct: (row: IDuplicateRow) => setDeciding(row),
    closeDistinct: () => setDeciding(undefined),
    isResolving: resolve.isPending,
    markDistinct: (reason: string) => {
      if (!deciding) return;
      resolve.mutate(
        { id: deciding.id, reason },
        {
          onSuccess: () => {
            setDeciding(undefined);
            void message.success("Marked as different people. Anyone waiting on this check gets their pass.");
          },
          onError: (error) => void message.error(spctErrorMessage(error, "Couldn't save the decision.")),
        },
      );
    },
  };
};
