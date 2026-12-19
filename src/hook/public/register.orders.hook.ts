import { useEffect, useRef } from "react";
import type { IMyAttendee, IMyRegistrationResponse } from "../../models/data/spct/spct.public.response";
import { useMerchBagStore } from "../../store/data/public/merch.bag.store";
import { useRegistrationDraftStore, type IPlannedOrder } from "../../store/data/public/registration.draft.store";
import { comparableName, orderItems, quotedTotal } from "../../utils/merch.utils";
import { isSpctError, spctErrorMessage } from "../../utils/spct.error.utils";
import { usePlaceMyOrder } from "../data/spct/spct.merch.hook";

/**
 * Who in the API's list a planned order is for: the contact is the organizer; a classmate is
 * found by name, and only when the name is certain (nobody else in the group shares it).
 */
export const matchAttendee = (order: IPlannedOrder, attendees: IMyAttendee[]) => {
  if (order.organizer) return attendees.find((a) => a.organizer);
  if (!order.unique) return undefined;
  const name = comparableName(order.apiName);
  const found = attendees.filter((a) => !a.organizer && a.status !== "merged" && comparableName(a.name) === name);
  return found.length === 1 ? found[0] : undefined;
};

const PAYMENT: Record<string, string> = { unpaid: "Unpaid", paid: "Paid", cancelled: "Cancelled" };

/**
 * The passes step's merchandise: once the code has signed this browser in to the group, each
 * person's lines become one order. One at a time, each with the key it was given at submission,
 * so a retry after a lost answer is the same order. A failure never holds back the passes.
 */
export const useRegisterOrdersHook = (registration: IMyRegistrationResponse | undefined) => {
  const orders = useRegistrationDraftStore((state) => state.orders);
  const setOutcome = useRegistrationDraftStore((state) => state.setOutcome);
  const dropFromBag = useMerchBagStore((state) => state.drop);
  const place = usePlaceMyOrder();
  const { mutateAsync } = place;
  // Owners being reserved right now: the group refetches after each order and must not start them again.
  const busy = useRef(new Set<string>());

  useEffect(() => {
    if (!registration) return;
    const todo = orders.filter((o) => !o.outcome && !busy.current.has(o.owner));
    if (!todo.length) return;
    todo.forEach((o) => busy.current.add(o.owner));
    const attendees = registration.attendees;
    void (async () => {
      for (const order of todo) {
        try {
          const attendee = matchAttendee(order, attendees);
          if (!attendee) setOutcome(order.owner, { state: "unmatched" });
          else if (attendee.status === "review") setOutcome(order.owner, { state: "waiting" });
          else if (attendee.status !== "active") {
            setOutcome(order.owner, { state: "failed", message: "Orders are only for people who are attending.", unknown: false });
          } else {
            const total = quotedTotal(order.lines);
            try {
              const result = await mutateAsync({ body: { attendeeId: attendee.id, items: orderItems(order.lines), quotedTotal: total }, key: order.key });
              setOutcome(order.owner, { state: "placed", number: result.data.number, total: result.data.total ?? total, payment: result.data.payment ?? "unpaid" });
              dropFromBag(order.lines.map((l) => l.fromBag).filter((id): id is string => !!id));
            } catch (error) {
              setOutcome(order.owner, {
                state: "failed",
                message: spctErrorMessage(error, "We couldn’t reserve this. Try again in a moment."),
                // No answer at all: it may or may not have gone through, so only the same key may try again.
                unknown: !isSpctError(error) || error.status === 0,
              });
            }
          }
        } finally {
          busy.current.delete(order.owner);
        }
      }
    })();
  }, [registration, orders, setOutcome, dropFromBag, mutateAsync]);

  return {
    orders: orders.map((o) => ({
      owner: o.owner,
      name: o.name,
      lines: o.lines.map((l) => [l.name, l.sizes, `Qty ${l.quantity}`].filter(Boolean).join(" · ")),
      total: quotedTotal(o.lines),
      outcome: o.outcome,
      paymentLabel: o.outcome?.state === "placed" ? (PAYMENT[o.outcome.payment] ?? o.outcome.payment) : "",
    })),
    /** Try an order again whose answer never came, with the same key. */
    retry: (owner: string) => setOutcome(owner, undefined),
  };
};
