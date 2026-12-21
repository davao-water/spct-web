import { useState } from "react";
import { Form, message } from "antd";
import { useToken } from "../../App";
import type { IStaffMember, IStaffRole } from "../../models/data/spct/spct.admin.response";
import { SpctAdminServices } from "../../services/data/spct/spct.admin.services";
import { useAdminMutation } from "../data/spct/spct.admin.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useGrantRoleHook } from "./users.grant.hook";
import { adminErrorMessage, isStale, roleText } from "../../components/spct/admin/admin.utils";
import { spctFieldErrors } from "../../utils/spct.error.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

export type StateMove = "active" | "locked" | "disabled";

interface IMoveCopy {
  label: string;
  title: string;
  explain: string;
  done: string;
  danger: boolean;
}

/** What each account change does, said before the operator confirms it. */
const MOVES = (name: string, unlock: boolean): Record<StateMove, IMoveCopy> => ({
  locked: {
    label: "Lock account",
    title: `Lock ${name}'s account`,
    explain: "Their sessions end now and they can't sign in until someone unlocks the account. Their roles stay.",
    done: "Account locked",
    danger: true,
  },
  disabled: {
    label: "Disable account",
    title: `Disable ${name}'s account`,
    explain: "Their sessions end now and the account stays off in every event until someone reactivates it. Their roles stay.",
    done: "Account disabled",
    danger: true,
  },
  active: {
    label: unlock ? "Unlock account" : "Reactivate account",
    title: `${unlock ? "Unlock" : "Reactivate"} ${name}'s account`,
    explain: "They can sign in again with their roles here. Someone who never signed in goes back to invited.",
    done: unlock ? "Account unlocked" : "Account reactivated",
    danger: false,
  },
});

const MOVES_FROM: Record<IStaffMember["status"], StateMove[]> = {
  invited: ["disabled"],
  active: ["locked", "disabled"],
  locked: ["active", "disabled"],
  disabled: ["active"],
};

const ended = (n: number | undefined) => (n ? ` ${n} session${n === 1 ? "" : "s"} ended.` : "");

/**
 * A team member's record: their roles here (give and remove), and their account state (lock,
 * disable, reactivate) with a reason. Every write sends the version the operator was looking at;
 * the server's refusals (your own account, the last administrator, another event) are shown as sent.
 */
export const useMemberHook = (member: IStaffMember | undefined) => {
  const { token } = useToken();
  const [reasonForm] = Form.useForm<{ reason: string }>();
  const [move, setMove] = useState<StateMove>();
  const [moveError, setMoveError] = useState<string>();
  const [removing, setRemoving] = useState<IStaffRole>();
  const [removeError, setRemoveError] = useState<string>();
  const sendState = useWriteKey();
  const sendRevoke = useWriteKey();
  const grant = useGrantRoleHook(member && { id: member.id, name: member.name, held: member.roles.map((r) => r.role) });

  const setState = useAdminMutation((v: { id: string; version: number; body: { status: StateMove; reason: string } }) =>
    sendState(v, (key) => SpctAdminServices.setState(v.id, v.body, v.version, key)),
  );
  const revoke = useAdminMutation((v: { id: string; version: number }) => sendRevoke(v, (key) => SpctAdminServices.revoke(v.id, v.version, key)));

  const name = member?.name ?? "";
  const copy = MOVES(name, member?.status === "locked");

  const closeMove = () => {
    setMove(undefined);
    setMoveError(undefined);
    reasonForm.resetFields();
  };

  return {
    themeVars: themeTokenVars(token),
    member,
    grant,
    canGrant: !!member && (member.status === "active" || member.status === "invited"),
    moves: member && !member.you ? MOVES_FROM[member.status].map((m) => ({ key: m, ...copy[m] })) : [],

    move: move ? { key: move, ...copy[move] } : undefined,
    reasonForm,
    moveError,
    isMoving: setState.isPending,
    openMove: (m: StateMove) => {
      setMoveError(undefined);
      setMove(m);
    },
    closeMove,
    confirmMove: (v: { reason: string }) => {
      if (!member || !move) return;
      setMoveError(undefined);
      setState.mutate(
        { id: member.id, version: member.version, body: { status: move, reason: v.reason.trim() } },
        {
          onSuccess: (r) => {
            const next = r.data.status;
            const what = move === "active" && next === "invited" ? "Account back to invited: they haven't signed in yet." : `${copy[move].done}.`;
            void message.success(`${what}${ended(r.data.sessionsEnded)}`);
            closeMove();
          },
          onError: (e) => {
            if (isStale(e)) {
              // The list is read again after every write, so the record now holds the newer version.
              closeMove();
              void message.warning(adminErrorMessage(e, ""));
              return;
            }
            const reason = spctFieldErrors(e).reason;
            if (reason) {
              reasonForm.setFields([{ name: "reason", errors: [reason] }]);
              return;
            }
            setMoveError(adminErrorMessage(e, "Couldn't change the account. Try again."));
          },
        },
      );
    },

    removing,
    removingText: removing ? roleText(removing) : "",
    removeError,
    isRemoving: revoke.isPending,
    openRemove: (r: IStaffRole) => {
      setRemoveError(undefined);
      setRemoving(r);
    },
    closeRemove: () => {
      setRemoving(undefined);
      setRemoveError(undefined);
    },
    confirmRemove: () => {
      if (!removing) return;
      setRemoveError(undefined);
      revoke.mutate(
        { id: removing.assignmentId, version: removing.version },
        {
          onSuccess: (r) => {
            const none = r.data.sessionsEnded ? ` They have no role here now:${ended(r.data.sessionsEnded)}` : "";
            void message.success(`Removed ${roleText(removing)} from ${name}.${none}`);
            setRemoving(undefined);
          },
          onError: (e) => setRemoveError(adminErrorMessage(e, "Couldn't remove that role. Try again.")),
        },
      );
    },
  };
};
