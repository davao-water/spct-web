import { useEffect, useRef, useState } from "react";
import { message } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import { useToken } from "../../App";
import type { PaymentMethodEnum } from "../../enums/payment.method.enum";
import type { IPaymentDecision } from "../../models/data/payment/payment.request";
import { getApiErrorMessage } from "../../utils/error.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";
import { useCurrentEventHook } from "../event/current.event.hook";
import { usePaymentQueue, useReviewPayment } from "../data/payment/payment.hook";

export type IMethodFilter = "all" | PaymentMethodEnum;

type IOptions = {
  open: boolean;
  /** Start on this proof (a row's Review button) instead of the oldest. */
  startProofId?: number;
  onClose: () => void;
};

/** Typing in these must not trigger the drawer's single-key shortcuts. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/**
 * The payment review drawer: walk the queue oldest first, compare the receipt
 * with the record, then approve or reject (with a note). A / R / J / K do the
 * same from the keyboard.
 */
export const useVerifyPaymentHook = ({ open, startProofId, onClose }: IOptions) => {
  const { token } = useToken();
  const { eventId } = useCurrentEventHook();
  const [method, setMethodState] = useState<IMethodFilter>("all");
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState("");
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const noteRef = useRef<TextAreaRef>(null);

  const queue = usePaymentQueue(
    open && eventId != null
      ? { eventId, method: method === "all" ? undefined : method }
      : null,
  );
  const review = useReviewPayment();

  const items = queue.data?.items ?? [];
  const position = Math.min(index, Math.max(items.length - 1, 0));
  const proof = items[position];

  // The drawer is remounted for each opening (see the dashboard's
  // `reviewSession`), so this runs once per opening: when the queue arrives,
  // jump to the requested proof; without one, stay on the oldest.
  const [jumped, setJumped] = useState(startProofId == null);
  if (!jumped && items.length) {
    setJumped(true);
    const at = items.findIndex((p) => p.id === startProofId);
    if (at >= 0) setIndex(at);
  }

  // A new proof starts with a blank note and an unturned receipt.
  const [shownProofId, setShownProofId] = useState<number | undefined>(undefined);
  if (proof?.id !== shownProofId) {
    setShownProofId(proof?.id);
    setNote("");
    setZoom(1);
    setRotation(0);
  }

  const setMethod = (next: IMethodFilter) => {
    setMethodState(next);
    setIndex(0);
  };
  const next = () => setIndex((i) => Math.min(i + 1, Math.max(items.length - 1, 0)));
  const previous = () => setIndex((i) => Math.max(i - 1, 0));

  const decide = async (decision: IPaymentDecision) => {
    if (!proof || review.isPending) return;
    if (decision === "reject" && !note.trim()) {
      message.warning("Add a note first — it tells the registrant what to fix.");
      noteRef.current?.focus();
      return;
    }
    try {
      await review.mutateAsync({ proofId: proof.id, decision, note: note.trim() || undefined });
      message.success(
        decision === "approve"
          ? `Approved ${proof.fullName}'s payment.`
          : `Rejected ${proof.fullName}'s payment. They'll get your note by email.`,
      );
      // The queue refetches without this proof, so the same position now holds
      // the next one. Closing when it was the last keeps the count honest.
      if (items.length <= 1) onClose();
    } catch (error) {
      message.error(getApiErrorMessage(error, "Couldn't save the decision."));
    }
  };

  // The latest handlers for the key listener, without re-binding it each render.
  const keys = useRef({ next, previous, decide });
  useEffect(() => {
    keys.current = { next, previous, decide };
  });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === "a") keys.current.decide("approve");
      else if (key === "r") keys.current.decide("reject");
      else if (key === "j") keys.current.next();
      else if (key === "k") keys.current.previous();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return {
    // The drawer is portalled outside the layout, so it carries the theme vars.
    themeVars: themeTokenVars(token),
    method,
    setMethod,
    counts: queue.data?.counts,
    proof,
    position,
    total: items.length,
    isLoading: queue.isLoading,
    error: queue.isError ? getApiErrorMessage(queue.error, "Couldn't load the payments.") : undefined,
    refetch: queue.refetch,
    next,
    previous,
    note,
    setNote,
    noteRef,
    approve: () => decide("approve"),
    reject: () => decide("reject"),
    isSaving: review.isPending,
    savingDecision: review.isPending ? review.variables?.decision : undefined,
    zoom,
    zoomIn: () => setZoom((z) => (z >= 2 ? 1 : z + 0.5)),
    rotation,
    rotate: () => setRotation((r) => (r + 90) % 360),
  };
};
