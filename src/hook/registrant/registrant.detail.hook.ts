import { useState } from "react";
import { message } from "antd";
import { useNavigate, useParams } from "react-router";
import type { IPaymentRecordResponse } from "../../models/data/payment/payment.response";
import { registrantsAllPath } from "../../routes/common/main.route";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatPeso } from "../../utils/format.utils";
import {
  useAddRegistrantNote,
  useDeleteRegistrant,
  useRefundPayment,
  useRegistrantDetail,
  useRegistrationTypes,
  useSetRegistrationStatus,
  useWaivePayment,
} from "../data/registrant/registrant.admin.hook";
import { useGuestFormHook } from "./guest.form.hook";
import { useRecordPaymentHook } from "./record.payment.hook";
import { showSaveError, useAdminThemeVars } from "./registrant.common.hook";
import { useRegistrantFormHook } from "./registrant.form.hook";

const NOTE_BOX_ID = "registrant-note";

export type IRegistrantTab = "profile" | "registration" | "payment" | "guests" | "attendance" | "activity";

/** The confirmations that ask why. */
type IReasonAsk =
  | { kind: "cancel" }
  | { kind: "waive" }
  | { kind: "refund"; payment: IPaymentRecordResponse }
  | { kind: "refunded"; payment: IPaymentRecordResponse };

const REASON_COPY: Record<IReasonAsk["kind"], { title: string; label: string; okText: string; danger: boolean; required: boolean; description: string }> = {
  cancel: {
    title: "Cancel this registration?",
    label: "Reason",
    okText: "Cancel registration",
    danger: true,
    required: false,
    description: "Their pass stops working and they drop out of the counts. You can reinstate it later.",
  },
  waive: {
    title: "Waive the fee?",
    label: "Why is it waived?",
    okText: "Waive fee",
    danger: false,
    required: true,
    description: "The registration is confirmed with nothing to pay. A payment still waiting for review is closed.",
  },
  refund: {
    title: "Refund this payment?",
    label: "Reason",
    okText: "Mark refund pending",
    danger: true,
    required: false,
    description: "Marks the payment as owed back. Mark it refunded once the money is returned.",
  },
  refunded: {
    title: "Mark as refunded?",
    label: "How was it returned?",
    okText: "Mark refunded",
    danger: false,
    required: false,
    description: "Records that the money has been returned to the registrant.",
  },
};

/**
 * A registrant's record: the header's actions (edit, confirm, verify, record
 * payment, note, cancel, delete), the tabs, guests, payments and activity.
 */
export const useRegistrantDetailHook = () => {
  const { registrantId } = useParams();
  const navigate = useNavigate();
  const detail = useRegistrantDetail(registrantId);
  const r = detail.data;
  const types = useRegistrationTypes(r?.eventId ?? null);
  const themeVars = useAdminThemeVars();

  const form = useRegistrantFormHook();
  const guestForm = useGuestFormHook();
  const recordPayment = useRecordPaymentHook();
  const setStatus = useSetRegistrationStatus();
  const remove = useDeleteRegistrant();
  const addNote = useAddRegistrantNote();
  const waive = useWaivePayment();
  const refund = useRefundPayment();

  const [tab, setTab] = useState<IRegistrantTab>("payment");
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState<IReasonAsk | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // Keyed by `session`, so each opening of the review drawer starts fresh.
  const [drawer, setDrawer] = useState({ open: false, session: 0 });

  const type = types.data?.find((t) => t.id === r?.typeId);
  const balance = r ? Math.max(r.totalAmount - r.amountPaid, 0) : 0;
  const isCancelled = r?.registrationStatus === "cancelled";
  const isSettled = r?.paymentStatus === "verified" || r?.paymentStatus === "waived";

  const changeStatus = (status: "confirmed" | "pending" | "cancelled", reason?: string) => {
    if (!r) return;
    setStatus.mutate(
      { id: r.id, status, reason },
      {
        onSuccess: () => {
          message.success(
            status === "confirmed" ? "Registration confirmed." : status === "cancelled" ? "Registration cancelled." : "Registration reinstated.",
          );
          setAsking(null);
        },
        onError: showSaveError,
      },
    );
  };

  const submitReason = (reason: string) => {
    if (!r || !asking) return;
    const done = (text: string) => ({
      onSuccess: () => {
        message.success(text);
        setAsking(null);
      },
      onError: showSaveError,
    });
    if (asking.kind === "cancel") changeStatus("cancelled", reason || undefined);
    else if (asking.kind === "waive") waive.mutate({ registrantId: r.id, reason }, done("Fee waived."));
    else
      refund.mutate(
        { paymentId: asking.payment.id, completed: asking.kind === "refunded", reason: reason || undefined },
        done(asking.kind === "refunded" ? "Marked refunded." : "Refund marked pending."),
      );
  };

  const saveNote = () => {
    if (!r || !note.trim()) return;
    addNote.mutate(
      { registrantId: r.id, note: note.trim() },
      {
        onSuccess: () => {
          setNote("");
          message.success("Note added.");
        },
        onError: showSaveError,
      },
    );
  };

  return {
    registrant: r,
    isLoading: detail.isLoading,
    error: detail.isError ? getApiErrorMessage(detail.error, "This registrant didn’t load.") : undefined,
    refetch: detail.refetch,
    themeVars,
    backPath: registrantsAllPath,

    tab,
    setTab,
    type,
    balance,
    isCancelled,
    isSettled,

    // Header actions
    form,
    edit: () => r && form.openEdit(r),
    confirm: () => changeStatus("confirmed"),
    reinstate: () => changeStatus("pending"),
    isChangingStatus: setStatus.isPending,
    askCancel: () => setAsking({ kind: "cancel" }),
    confirmingDelete,
    askDelete: () => setConfirmingDelete(true),
    closeDelete: () => setConfirmingDelete(false),
    remove: () =>
      r &&
      remove.mutate(r.id, {
        onSuccess: () => {
          message.success(`${r.fullName} deleted.`);
          navigate(registrantsAllPath, { replace: true });
        },
        onError: showSaveError,
      }),
    isRemoving: remove.isPending,

    // Payments
    drawer,
    openReview: () => setDrawer((d) => ({ open: true, session: d.session + 1 })),
    closeReview: () => setDrawer((d) => ({ ...d, open: false })),
    recordPayment,
    openRecordPayment: () =>
      r && recordPayment.open({ id: r.id, label: `${r.fullName} · ${r.referenceNo}`, balance }),
    askWaive: () => setAsking({ kind: "waive" }),
    askRefund: (payment: IPaymentRecordResponse) => setAsking({ kind: "refund", payment }),
    askRefunded: (payment: IPaymentRecordResponse) => setAsking({ kind: "refunded", payment }),

    // The reason modal
    asking: asking && {
      ...REASON_COPY[asking.kind],
      description:
        asking.kind === "refund" || asking.kind === "refunded"
          ? `${formatPeso(asking.payment.amountPaid)} · ${asking.payment.method}. ${REASON_COPY[asking.kind].description}`
          : REASON_COPY[asking.kind].description,
    },
    closeAsk: () => setAsking(null),
    submitReason,
    isAnswering: setStatus.isPending || waive.isPending || refund.isPending,

    // Guests
    guestForm,
    canAddGuest: !!r && !!type && r.guests.length < type.maxGuests && !isCancelled,

    // Notes
    note,
    setNote,
    /** The note box sits in the activity card, beside every tab but Activity's own. */
    focusNote: () => {
      if (tab === "activity") setTab("payment");
      setTimeout(() => document.getElementById(NOTE_BOX_ID)?.focus(), 0);
    },
    noteBoxId: NOTE_BOX_ID,
    saveNote,
    isSavingNote: addNote.isPending,
  };
};

export type IRegistrantDetailHook = ReturnType<typeof useRegistrantDetailHook>;
