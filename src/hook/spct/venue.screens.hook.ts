import { useState } from "react";
import { Form, message } from "antd";
import type { IStatusTone } from "../../components/common/status/StatusPill";
import type { IPairing, IPairingCode } from "../../models/data/spct/spct.eventday.response";
import { SpctEventDayServices } from "../../services/data/spct/spct.eventday.services";
import { useMonitorSnapshot } from "../data/spct/spct.eventday.hook";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useNow } from "../common/now.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { displayPath } from "../../routes/common/main.route";
import { isSpctError, spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { clockOffset, countdown, phtClock, relativeAgo } from "../../utils/spct.display.utils";
import { formatPht } from "../../utils/spct.merch.utils";

export interface IPairForm {
  label: string;
  hours: number;
}

export const PAIR_HOURS = [1, 2, 4, 6, 8, 12, 16, 24].map((h) => ({ value: h, label: h === 1 ? "1 hour" : `${h} hours` }));

/** A screen's state as words + tone; a stale one names when it stopped. */
const pairingPill = (p: IPairing): { label: string; tone: IStatusTone } => {
  if (p.status === "active" && p.stale) {
    const seen = p.lastSeenAt ?? p.pairedAt;
    return { label: seen ? `Not refreshing since ${phtClock(Date.parse(seen))}` : "Not refreshing", tone: "error" };
  }
  switch (p.status) {
    case "active":
      return { label: "Showing the display", tone: "success" };
    case "waiting":
      return { label: "Waiting for the code", tone: "warning" };
    case "expired":
      return { label: "Ended", tone: "neutral" };
    case "revoked":
      return { label: "Disconnected", tone: "neutral" };
  }
};

/**
 * Venue screens: one-time pairing codes (ten minutes, shown once), the paired screens with
 * their last refresh, and Disconnect. A screen that stops refreshing is flagged to the operator.
 */
export const useVenueScreensHook = () => {
  const { can } = useStaffAccess();
  const snapshot = useMonitorSnapshot();
  const localNow = useNow(1000);
  const send = useWriteKey();
  const [form] = Form.useForm<IPairForm>();
  const [issued, setIssued] = useState<IPairingCode>();
  const [formError, setFormError] = useState<string>();

  const snap = snapshot.data?.data;
  const now = localNow + clockOffset(snap?.serverTime, snapshot.dataUpdatedAt);
  const wallOpen = snap?.wallOpen ?? true;
  const pairings = snap?.pairings ?? [];

  const create = useStaffMutation((v: IPairForm) => send(v, (key) => SpctEventDayServices.createPairing(v, key)));
  const revoke = useStaffMutation((id: string) => send({ revoke: id }, (key) => SpctEventDayServices.revokePairing(id, key)));

  const issuedRow = issued && pairings.find((p) => p.id === issued.id);
  const codeLeft = issued ? Date.parse(issued.codeExpiresAt) - now : 0;
  const issuedState = !issued
    ? undefined
    : issuedRow?.status === "active"
      ? ("paired" as const)
      : issuedRow?.status === "revoked"
        ? ("revoked" as const)
        : codeLeft <= 0
          ? ("expired" as const)
          : ("waiting" as const);

  const stale = pairings.filter((p) => p.status === "active" && p.stale);

  return {
    form,
    canPair: can("monitor") && wallOpen,
    wallOpen,
    isCreating: create.isPending,
    formError,
    displayUrl: `${window.location.origin}${displayPath}`,
    create: (v: IPairForm) => {
      setFormError(undefined);
      create.mutate(
        { label: v.label.trim(), hours: v.hours },
        {
          onSuccess: (r) => {
            setIssued(r);
            form.resetFields();
          },
          onError: (error) => {
            const fields = spctFieldErrors(error);
            const known = (["label", "hours"] as const).filter((n) => fields[n]);
            form.setFields(known.map((name) => ({ name, errors: [fields[name]] })));
            if (!known.length) {
              setFormError(
                isSpctError(error) && error.code === "wall_closed"
                  ? "The venue display is switched off in event settings, so no new screens can be paired."
                  : spctErrorMessage(error, "Couldn't create a pairing code."),
              );
            }
          },
        },
      );
    },
    issued,
    issuedState,
    codeCountdown: countdown(codeLeft),
    dismissIssued: () => setIssued(undefined),

    staleWarnings: stale.map((p) => ({
      id: p.id,
      text: `${p.label} hasn't refreshed since ${phtClock(Date.parse(p.lastSeenAt ?? p.pairedAt ?? p.createdAt))}. Check its network connection, or disconnect it and pair again.`,
    })),
    rows: pairings.map((p) => {
      const seen = p.lastSeenAt ?? p.pairedAt;
      const meta =
        p.status === "active"
          ? `Last refresh ${relativeAgo(seen, now)} · paired until ${formatPht(p.expiresAt!)}`
          : p.status === "waiting"
            ? `Code made by ${p.createdBy} · usable until ${phtClock(Date.parse(p.codeExpiresAt))}`
            : seen
              ? `Last refresh ${phtClock(Date.parse(seen))}`
              : `Code made by ${p.createdBy} · never used`;
      return { ...p, pill: pairingPill(p), meta, canRevoke: can("monitor") && (p.status === "active" || p.status === "waiting") };
    }),
    isRevoking: (id: string) => revoke.isPending && revoke.variables === id,
    disconnect: (p: IPairing) =>
      revoke.mutate(p.id, {
        onSuccess: () => {
          if (issued?.id === p.id) setIssued(undefined);
          void message.success(`${p.label} disconnected. It goes back to the pairing page on its next refresh.`);
        },
        onError: (error) => {
          if (isSpctError(error) && error.code === "already_revoked") {
            void snapshot.refetch();
            void message.info(`${p.label} was already disconnected.`);
            return;
          }
          void message.error(spctErrorMessage(error, `Couldn't disconnect ${p.label}.`));
        },
      }),
  };
};
