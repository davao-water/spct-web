import { useState } from "react";
import type { IMyRegistrationResponse } from "../../models/data/spct/spct.public.response";
import { useToast } from "../../store/common/toast.store";
import { useMerchBagStore } from "../../store/data/public/merch.bag.store";
import { formatCentavos } from "../../utils/format.utils";
import { choiceProblem, MAX_QUANTITY, orderItems, orderStatusLabel, sameItem, type IMerchChoice } from "../../utils/merch.utils";
import { isSpctError, spctErrorMessage } from "../../utils/spct.error.utils";
import { useCatalog, usePlaceMyOrder } from "../data/spct/spct.merch.hook";
import { bagView } from "./merch.bag.hook";
import { useMerchPickerHook } from "./merch.picker.hook";
import { useWriteKey } from "./write.key.hook";

interface IFormLine extends IMerchChoice {
  key: string;
  fromBag?: string;
}

const PAYMENT_TONE = { unpaid: "review", paid: "active", cancelled: "cancelled" } as const;

/**
 * My Registration's merchandise: the group's orders with payment and pickup as the committee
 * recorded them, and a form to reserve more for one active person. Lines are priced from the live
 * catalog, so after a "prices changed" refusal the next try quotes the new price.
 */
export const useMyMerchandiseHook = (registration: IMyRegistrationResponse | undefined) => {
  const toast = useToast();
  const catalog = useCatalog();
  const products = catalog.data?.products;
  const salesOpen = !!catalog.data?.salesOpen;
  const attendees = registration?.attendees ?? [];
  const active = attendees.filter((a) => a.status === "active");
  const waiting = attendees.filter((a) => a.status === "review");

  const orders = (registration?.orders ?? []).map((o) => {
    const person = attendees.find((a) => a.id === o.attendeeId);
    return {
      ...o,
      name: person?.name ?? "Someone no longer on the list",
      attendeeCancelled: person?.status === "cancelled",
      statusLabel: orderStatusLabel(o),
      tone: PAYMENT_TONE[o.payment],
      // Counts per part only matter once something has been handed over.
      showReleased: o.pickup === "partial" || o.pickup === "claimed",
    };
  });

  // ─ Reserve more ─
  const [open, setOpen] = useState(false);
  const [owner, setOwner] = useState("");
  const [lines, setLines] = useState<IFormLine[]>([]);
  const [error, setError] = useState("");
  const picker = useMerchPickerHook(products);
  const writeKey = useWriteKey();
  const place = usePlaceMyOrder();
  const dropFromBag = useMerchBagStore((state) => state.drop);
  const bagLines = bagView(useMerchBagStore((state) => state.lines), products);
  const ownerValue = active.some((a) => a.id === owner) ? owner : (active[0]?.id ?? "");
  const ownerName = active.find((a) => a.id === ownerValue)?.name ?? "";

  const priced = lines.map((l) => {
    const price = products?.find((p) => p.id === l.productId)?.price ?? l.price;
    return { ...l, price, amount: price * l.quantity, problem: choiceProblem(l, products) };
  });
  const total = priced.reduce((t, l) => t + l.amount, 0);
  const copied = new Set(lines.map((l) => l.fromBag).filter(Boolean));
  const bagLeft = bagLines.filter((l) => !l.problem && !copied.has(l.id));

  const merge = (current: IFormLine[], added: Array<Omit<IFormLine, "key">>) => {
    const next = [...current];
    for (const line of added) {
      const i = next.findIndex((m) => sameItem(m, line));
      if (i >= 0) next[i] = { ...next[i], quantity: Math.min(MAX_QUANTITY, next[i].quantity + line.quantity) };
      else next.push({ ...line, key: crypto.randomUUID() });
    }
    return next;
  };

  const addLine = () => {
    const choice = picker.take();
    if (!choice) return;
    setError("");
    setLines((current) =>
      merge(current, [{ productId: choice.productId, skuIds: choice.skuIds, quantity: choice.quantity, name: choice.name, price: choice.price, sizes: choice.sizes }]),
    );
  };

  const reserve = async () => {
    if (place.isPending) return;
    if (!ownerValue) return setError("Choose who it’s for.");
    if (!priced.length) return setError("Add at least one item.");
    if (priced.some((l) => l.problem)) return setError("Remove the items that can’t be reserved, then try again.");
    const body = { attendeeId: ownerValue, items: orderItems(priced), quotedTotal: total };
    setError("");
    try {
      const result = await place.mutateAsync({ body, key: writeKey.keyFor(body) });
      writeKey.done();
      dropFromBag(lines.map((l) => l.fromBag).filter((id): id is string => !!id));
      setOpen(false);
      setLines([]);
      toast(`Reserved · ${result.data.number} · ${formatCentavos(result.data.total ?? total)} · Unpaid`);
    } catch (e) {
      // Only a lost answer may be the same write again; a refusal (a new price, sold out) starts a new one.
      if (!isSpctError(e) || e.status !== 0) writeKey.done();
      setError(spctErrorMessage(e, "We couldn’t reserve that. Try again."));
    }
  };

  return {
    orders,
    canAdd: salesOpen && active.length > 0,
    salesOpen,
    waitingNames: waiting.map((a) => a.name),
    open,
    openAdd: () => {
      picker.reset();
      setLines([]);
      setError("");
      setOpen(true);
    },
    closeAdd: () => setOpen(false),
    people: active.map((a) => ({ value: a.id, label: a.organizer ? `${a.name} (you)` : a.name })),
    owner: ownerValue,
    ownerName,
    setOwner: (id: string) => {
      setOwner(id);
      setError("");
    },
    picker,
    addLine,
    lines: priced,
    removeLine: (key: string) => setLines((current) => current.filter((l) => l.key !== key)),
    total,
    bagCount: bagLeft.reduce((n, l) => n + l.quantity, 0),
    copyBag: () =>
      setLines((current) =>
        merge(
          current,
          bagLeft.map((l) => ({ productId: l.productId, skuIds: l.skuIds, quantity: l.quantity, name: l.name, price: l.price, sizes: l.sizes, fromBag: l.id })),
        ),
      ),
    reserve,
    isReserving: place.isPending,
    error,
  };
};
