import { useEffect, useRef, useState } from "react";
import { message } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import type { Dayjs } from "dayjs";
import { useNavigate, useSearchParams } from "react-router";
import type { PaymentMethodEnum } from "../../enums/payment.method.enum";
import type { IPaymentDecision } from "../../models/data/payment/payment.request";
import type { IPaymentRecordResponse, IPaymentRecordStatus } from "../../models/data/payment/payment.response";
import { exportsPath, registrantDetailPath } from "../../routes/common/main.route";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatPeso } from "../../utils/format.utils";
import { usePaymentQueue, useReviewPayment } from "../data/payment/payment.hook";
import { usePaymentRows, useRefundPayment } from "../data/registrant/registrant.admin.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { useRecordPaymentHook } from "../registrant/record.payment.hook";
import { showSaveError, useAdminThemeVars } from "../registrant/registrant.common.hook";

export type IPaymentsView = "verify" | "all";

const SEARCH_DELAY_MS = 350;
const PAGE_SIZE = 10;

/** Typing in these must not trigger the single-key shortcuts. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/**
 * Payments: the To verify queue beside the payment under review (V verify,
 * R reject, J/K next and previous), All payments with refunds, and recording
 * a payment taken at the office. `?view=all` opens All payments.
 */
export const usePaymentsHook = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { eventId } = useCurrentEventHook();
  const themeVars = useAdminThemeVars();
  const recordPayment = useRecordPaymentHook();
  const view: IPaymentsView = params.get("view") === "all" ? "all" : "verify";
  const setView = (next: IPaymentsView) =>
    setParams((current) => {
      if (next === "all") current.set("view", "all");
      else current.delete("view");
      return current;
    });

  // ─── To verify ─────────────────────────────────────────────────────────────
  const [method, setMethod] = useState<PaymentMethodEnum>();
  const [batch, setBatch] = useState<number>();
  const [dates, setDates] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const [note, setNote] = useState("");
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const noteRef = useRef<TextAreaRef>(null);

  const queue = usePaymentQueue(eventId == null ? null : { eventId, method });
  const review = useReviewPayment();
  const [from, to] = dates ?? [null, null];
  const queueItems = (queue.data?.items ?? []).filter(
    (p) =>
      (!batch || p.batch === batch) &&
      (!from || !from.isAfter(p.uploadedAt, "day")) &&
      (!to || !to.isBefore(p.uploadedAt, "day")),
  );
  const selectedIndex = Math.max(
    queueItems.findIndex((p) => p.id === selectedId),
    0,
  );
  const selected = queueItems[selectedIndex];

  // A new payment starts with a blank note and an unturned receipt.
  const [shownId, setShownId] = useState<string>();
  if (selected?.id !== shownId) {
    setShownId(selected?.id);
    setNote("");
    setZoom(1);
    setRotation(0);
  }

  const step = (by: number) => {
    const next = queueItems[Math.min(Math.max(selectedIndex + by, 0), queueItems.length - 1)];
    if (next) setSelectedId(next.id);
  };

  const decide = async (decision: IPaymentDecision) => {
    if (!selected || review.isPending) return;
    if (decision === "reject" && !note.trim()) {
      message.warning("Add a note first — it tells the registrant what to fix.");
      noteRef.current?.focus();
      return;
    }
    // The queue refetches without this one; the payment after it takes its place.
    const after = queueItems[selectedIndex + 1] ?? queueItems[selectedIndex - 1];
    try {
      await review.mutateAsync({ proofId: selected.id, decision, note: note.trim() || undefined });
      message.success(
        decision === "approve"
          ? `Verified ${selected.fullName}’s payment.`
          : `Rejected ${selected.fullName}’s payment. They’ll get your note by email.`,
      );
      setSelectedId(after?.id);
    } catch (error) {
      message.error(getApiErrorMessage(error, "Couldn’t save the decision."));
    }
  };

  // ─── All payments ──────────────────────────────────────────────────────────
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatusState] = useState<IPaymentRecordStatus>();
  const [allMethod, setAllMethodState] = useState<PaymentMethodEnum>();
  const [page, setPage] = useState(1);
  const [refunding, setRefunding] = useState<{ payment: IPaymentRecordResponse; completed: boolean } | null>(null);
  const refund = useRefundPayment();

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const all = usePaymentRows(
    eventId == null || view !== "all"
      ? null
      : { eventId, status, method: allMethod, search: search || undefined, page, pageSize: PAGE_SIZE },
  );

  // The latest handlers for the key listener, without re-binding it each render.
  // An open modal (Record payment, a refund) owns the keyboard.
  const blocked = recordPayment.isOpen || refunding != null;
  const keys = useRef({ step, decide, blocked });
  useEffect(() => {
    keys.current = { step, decide, blocked };
  });
  useEffect(() => {
    if (view !== "verify") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
      if (keys.current.blocked) return;
      const key = event.key.toLowerCase();
      if (key === "v") keys.current.decide("approve");
      else if (key === "r") keys.current.decide("reject");
      else if (key === "j") keys.current.step(1);
      else if (key === "k") keys.current.step(-1);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view]);

  const submitRefund = (reason: string) => {
    if (!refunding) return;
    refund.mutate(
      { paymentId: refunding.payment.id, completed: refunding.completed, reason: reason || undefined },
      {
        onSuccess: () => {
          message.success(refunding.completed ? "Marked refunded." : "Refund marked pending.");
          setRefunding(null);
        },
        onError: showSaveError,
      },
    );
  };

  return {
    themeVars,
    view,
    setView,
    toVerify: queue.data?.counts.all ?? 0,
    goToExports: () => navigate(exportsPath),
    openRegistrant: (id: string) => navigate(registrantDetailPath(id)),
    recordPayment,

    // To verify
    method,
    setMethod,
    batch,
    setBatch,
    batchOptions: [...new Set((queue.data?.items ?? []).map((p) => p.batch))]
      .sort((a, b) => b - a)
      .map((b) => ({ value: b, label: `Batch ${b}` })),
    dates,
    setDates,
    isQueueFiltered: Boolean(method || batch || dates),
    clearQueueFilters: () => {
      setMethod(undefined);
      setBatch(undefined);
      setDates(null);
    },
    queueItems,
    isQueueLoading: queue.isLoading,
    queueError: queue.isError ? getApiErrorMessage(queue.error, "Couldn’t load the payments.") : undefined,
    refetchQueue: queue.refetch,
    selected,
    select: setSelectedId,
    position: selectedIndex,
    next: () => step(1),
    previous: () => step(-1),
    note,
    setNote,
    noteRef,
    verify: () => decide("approve"),
    reject: () => decide("reject"),
    savingDecision: review.isPending ? review.variables?.decision : undefined,
    shortBy: selected ? Math.max(selected.amountExpected - selected.amountPaid, 0) : 0,
    zoom,
    zoomIn: () => setZoom((z) => (z >= 2 ? 1 : z + 0.5)),
    rotation,
    rotate: () => setRotation((r) => (r + 90) % 360),

    // All payments
    searchInput,
    setSearchInput,
    status,
    setStatus: (value?: IPaymentRecordStatus) => {
      setStatusState(value);
      setPage(1);
    },
    allMethod,
    setAllMethod: (value?: PaymentMethodEnum) => {
      setAllMethodState(value);
      setPage(1);
    },
    counts: all.data?.counts,
    rows: all.data?.items ?? [],
    total: all.data?.total ?? 0,
    page,
    pageSize: PAGE_SIZE,
    setPage,
    isLoading: all.isLoading,
    error: all.isError ? getApiErrorMessage(all.error, "Couldn’t load the payments.") : undefined,
    refetch: all.refetch,
    reviewPayment: (id: string) => {
      setSelectedId(id);
      setView("verify");
    },
    refunding: refunding && {
      title: refunding.completed ? "Mark as refunded?" : "Refund this payment?",
      okText: refunding.completed ? "Mark refunded" : "Mark refund pending",
      description: `${refunding.payment.fullName} · ${formatPeso(refunding.payment.amountPaid)} · ${refunding.payment.method}. ${
        refunding.completed
          ? "Records that the money has been returned."
          : "Marks the payment as owed back. Mark it refunded once the money is returned."
      }`,
      danger: !refunding.completed,
    },
    askRefund: (payment: IPaymentRecordResponse, completed: boolean) => setRefunding({ payment, completed }),
    closeRefund: () => setRefunding(null),
    submitRefund,
    isRefunding: refund.isPending,
  };
};
