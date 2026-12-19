import { useEffect, useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import type { PaymentMethod } from "../../models/data/spct/spct.merch.request";
import type { IOrderDetail } from "../../models/data/spct/spct.merch.response";
import { SpctMerchServices } from "../../services/data/spct/spct.merch.services";
import { useMerchDeskStore } from "../../store/data/spct/merch.desk.store";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useOrder, useStaffProducts } from "../data/spct/spct.merch.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import {
  STALE_MESSAGE, downloadText, isStale, merchErrorMessage, receiptText, releaseParts, remaining,
} from "../../utils/spct.merch.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

export type IOrderDialog = "pay" | "ready" | "release" | "undo" | "cancel" | "reverse";

export interface IPaymentForm {
  method: PaymentMethod;
  reference?: string;
}

export interface IReleaseForm {
  recipient: string;
  /** Units to hand over, by allocation. */
  counts: Record<string, number | null | undefined>;
}

/**
 * One order in the drawer, and every action on it. Each write carries the version
 * the operator was looking at; if someone else acted first (412) the order is read
 * again and the operator is told, rather than their action landing on a changed order.
 */
export const useOrderDrawerHook = () => {
  const { token } = useToken();
  const { profile, can } = useStaffAccess();
  const orderId = useMerchDeskStore((s) => s.orderId);
  const close = useMerchDeskStore((s) => s.closeOrder);
  const startOrder = useMerchDeskStore((s) => s.startOrder);
  const intent = useMerchDeskStore((s) => s.intent);
  const clearIntent = useMerchDeskStore((s) => s.clearIntent);
  const order = useOrder(orderId);
  const products = useStaffProducts(!!orderId && can("pay"));
  const [dialog, setDialog] = useState<IOrderDialog>();
  const [dialogError, setDialogError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [stale, setStale] = useState(false);

  const sendPay = useWriteKey();
  const sendReady = useWriteKey();
  const sendRelease = useWriteKey();
  const sendUndo = useWriteKey();
  const sendCancel = useWriteKey();
  const sendReverse = useWriteKey();

  const d: IOrderDetail | undefined = order.data;
  const activePayment = d?.payments.find((p) => !p.reversedAt);
  const releases = d?.releases ?? [];
  const latestRelease = [...releases].reverse().find((r) => !r.undoAt);
  const releasedUnits = d ? d.lines.reduce((n, l) => n + l.parts.reduce((m, p) => m + p.released, 0), 0) : 0;
  const fresh = !!d && d.id === orderId && !order.isFetching;

  // A row button on the Releasing tab asked for a dialog: open it once the order is here and current.
  useEffect(() => {
    if (!intent || !fresh) return;
    clearIntent();
    setDialogError(undefined);
    setFieldErrors({});
    setDialog(intent);
  }, [intent, fresh, clearIntent]);

  const pay = useStaffMutation((v: { id: string; version: number; method: PaymentMethod; reference?: string; amount: number }) => {
    const body = { method: v.method, amount: v.amount, ...(v.reference ? { reference: v.reference } : {}) };
    return sendPay({ id: v.id, version: v.version, body }, (key) => SpctMerchServices.recordPayment(v.id, body, v.version, key));
  });
  const ready = useStaffMutation((v: { id: string; version: number }) =>
    sendReady(v, (key) => SpctMerchServices.markReady(v.id, v.version, key)),
  );
  const release = useStaffMutation((v: { id: string; version: number; recipient: string; parts: Array<{ allocationId: string; quantity: number }> }) => {
    const body = { recipient: v.recipient, parts: v.parts };
    return sendRelease({ id: v.id, version: v.version, body }, (key) => SpctMerchServices.release(v.id, body, v.version, key));
  });
  const undo = useStaffMutation((v: { releaseId: string; version: number; reason: string }) =>
    sendUndo(v, (key) => SpctMerchServices.undoRelease(v.releaseId, v.reason, v.version, key)),
  );
  const cancel = useStaffMutation((v: { id: string; version: number; reason: string }) =>
    sendCancel(v, (key) => SpctMerchServices.cancelOrder(v.id, v.reason, v.version, key)),
  );
  const reverse = useStaffMutation((v: { paymentId: string; version: number; reason: string }) =>
    sendReverse(v, (key) => SpctMerchServices.reversePayment(v.paymentId, v.reason, v.version, key)),
  );

  const openDialog = (which: IOrderDialog) => {
    setDialogError(undefined);
    setFieldErrors({});
    setStale(false);
    setDialog(which);
  };
  const closeDialog = () => setDialog(undefined);

  const done = (text: string) => () => {
    setDialog(undefined);
    setStale(false);
    void message.success(text);
  };

  const failed = (fallback: string) => (error: unknown) => {
    if (isStale(error)) {
      // The order moved on under the operator: show it as it is now, and say so.
      setDialog(undefined);
      setStale(true);
      void order.refetch();
      void message.warning(STALE_MESSAGE);
      return;
    }
    const text = merchErrorMessage(error, fallback);
    setFieldErrors(spctFieldErrors(error));
    setDialogError(text);
    // The reason dialogs have no room for an inline error; they stay open under the message.
    if (dialog === "undo" || dialog === "cancel" || dialog === "reverse") void message.error(text);
  };

  return {
    themeVars: themeTokenVars(token),
    open: !!orderId,
    close: () => {
      setDialog(undefined);
      setStale(false);
      close();
    },
    actor: profile?.name ?? "you",
    isLoading: !!orderId && order.isPending,
    error: order.error ? spctErrorMessage(order.error, "This order didn't load.") : undefined,
    refetch: () => void order.refetch(),
    order: d,
    activePayment,
    releases,
    latestRelease,
    remaining: d ? remaining(d.lines) : [],
    stale,
    dismissStale: () => setStale(false),
    methods: products.data?.methods ?? (["cash"] as PaymentMethod[]),

    canPay: !!d && can("pay") && d.payment === "unpaid",
    canCancel: !!d && can("create") && d.payment === "unpaid",
    canReverse: !!d && can("reverse") && d.payment === "paid" && !!activePayment && releasedUnits === 0,
    canReady: !!d && can("release") && d.payment === "paid" && !d.ready && d.pickup !== "claimed",
    canRelease: !!d && can("release") && d.payment === "paid" && d.ready && d.pickup !== "claimed",
    canUndo: !!d && can("return") && !!latestRelease,
    canReceipt: !!d && d.payment === "paid" && !!activePayment,
    canNewOrder: !!d && can("create") && d.attendee.status === "active",
    /** Explains a missing Reverse button when the reason isn't obvious. */
    reverseBlocked: !!d && can("reverse") && d.payment === "paid" && releasedUnits > 0,

    dialog,
    openDialog,
    closeDialog,
    dialogError,
    fieldErrors,
    isSaving: pay.isPending || ready.isPending || release.isPending || undo.isPending || cancel.isPending || reverse.isPending,

    recordPayment: (values: IPaymentForm) => {
      if (!d) return;
      const reference = values.reference?.trim() || undefined;
      pay.mutate(
        { id: d.id, version: d.version, method: values.method, reference, amount: d.total },
        { onSuccess: done(`Payment recorded for ${d.number}.`), onError: failed("Couldn't record the payment.") },
      );
    },
    markReady: () => {
      if (!d) return;
      ready.mutate(
        { id: d.id, version: d.version },
        { onSuccess: done(`${d.number} is ready for pickup.`), onError: failed("Couldn't mark the order ready.") },
      );
    },
    releaseItems: (values: IReleaseForm) => {
      if (!d) return;
      const parts = releaseParts(Object.entries(values.counts).map(([allocationId, n]) => ({ allocationId, quantity: Number(n ?? 0) })));
      if (!parts.length) {
        setDialogError("Hand over at least one item. Set only the items staying behind to zero.");
        return;
      }
      release.mutate(
        { id: d.id, version: d.version, recipient: values.recipient.trim(), parts },
        {
          onSuccess: (r) => done(r.data.pickup === "claimed" ? `${d.number} is fully claimed.` : `Handover recorded. ${d.number} is partially claimed.`)(),
          onError: failed("Couldn't record the handover."),
        },
      );
    },
    undoRelease: (reason: string) => {
      if (!d || !latestRelease) return;
      undo.mutate(
        { releaseId: latestRelease.id, version: d.version, reason },
        { onSuccess: done("Handover undone. The items are reserved for this order again."), onError: failed("Couldn't undo the handover.") },
      );
    },
    cancelOrder: (reason: string) => {
      if (!d) return;
      cancel.mutate(
        { id: d.id, version: d.version, reason },
        { onSuccess: done(`${d.number} cancelled. Its reserved stock is free again.`), onError: failed("Couldn't cancel the order.") },
      );
    },
    reversePayment: (reason: string) => {
      if (!d || !activePayment) return;
      reverse.mutate(
        { paymentId: activePayment.id, version: d.version, reason },
        { onSuccess: done("Payment record reversed. The order is unpaid again; its items stay reserved."), onError: failed("Couldn't reverse the payment.") },
      );
    },
    downloadReceipt: () => {
      if (d) downloadText(`${d.number}-acknowledgment.txt`, receiptText(d));
    },
    newOrderForBuyer: () => {
      if (d) startOrder({ id: d.attendee.id, name: d.attendee.name, batch: d.attendee.batch });
    },
  };
};
