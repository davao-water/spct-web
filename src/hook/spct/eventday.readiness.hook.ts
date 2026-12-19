import { message } from "antd";
import type { IOpeningCheck } from "../../models/data/spct/spct.eventday.response";
import { SpctEventDayServices } from "../../services/data/spct/spct.eventday.services";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useEventDaySummary } from "./eventday.top.hook";
import { useStaffAccess } from "./staff.access.hook";
import { deskErrorMessage, isStaleError, staleMessage } from "../../utils/spct.raffle.utils";

/**
 * Event day · Readiness: the eight opening checks. The first confirmation creates the check's
 * record; later confirm / reopen changes it with its version. Who and when come from the server.
 */
export const useEventDayReadinessHook = () => {
  const { can } = useStaffAccess();
  const summary = useEventDaySummary();
  const send = useWriteKey();
  const toggle = useStaffMutation((c: IOpeningCheck) =>
    send({ key: c.key, id: c.id, version: c.version, done: c.done }, (key) =>
      c.id === null
        ? SpctEventDayServices.createRecord({ kind: "check", check: c.key }, key)
        : SpctEventDayServices.updateRecord(c.id, { status: c.done ? "Open" : "Done" }, c.version ?? -1, key),
    ),
  );

  return {
    isFirstLoad: summary.isPending,
    checks: summary.data?.checks ?? [],
    done: summary.data?.checksDone ?? 0,
    canConfirm: can("operations"),
    busyKey: toggle.isPending ? toggle.variables?.key : undefined,
    toggle: (c: IOpeningCheck) =>
      toggle.mutate(c, {
        onSuccess: () => void message.success(c.done ? `${c.team} check reopened.` : `${c.team} check confirmed.`),
        onError: (e) => {
          void summary.refetch();
          const code = (e as { code?: string }).code;
          // Someone else got there first: the list now shows it as it is.
          if (isStaleError(e) || code === "check_exists" || code === "unchanged") {
            void message.warning(code === "unchanged" ? deskErrorMessage(e, "", "check") : staleMessage("check"));
            return;
          }
          void message.error(deskErrorMessage(e, "Couldn't save the check. Try again.", "check"));
        },
      }),
  };
};
