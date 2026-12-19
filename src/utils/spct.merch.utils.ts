import type { IStatusTone } from "../components/common/status/StatusPill";
import type { PaymentMethod } from "../models/data/spct/spct.merch.request";
import type { IOrderDetail, IOrderLine, OrderPayment, OrderPickup } from "../models/data/spct/spct.merch.response";
import { formatCentavos } from "./format.utils";
import { isSpctError, spctErrorMessage } from "./spct.error.utils";

/** The event runs on Manila time; every merchandise time and business day is shown in it. */
export const MANILA = "Asia/Manila";

const phtParts = new Intl.DateTimeFormat("en-US", {
  timeZone: MANILA,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const pht = (iso: string) =>
  Object.fromEntries(phtParts.formatToParts(new Date(iso)).map((p) => [p.type, p.value])) as Record<Intl.DateTimeFormatPartTypes, string>;

/** "16 May 2027, 3:12 PM" in Manila, whatever the device's zone — the app's usual date order. */
export const formatPht = (iso: string) => {
  const p = pht(iso);
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} ${p.dayPeriod.toUpperCase()}`;
};

/** "3:12 PM" in Manila. */
export const formatPhtClock = (iso: string) => {
  const p = pht(iso);
  return `${p.hour}:${p.minute} ${p.dayPeriod.toUpperCase()}`;
};

/** The Manila business day (YYYY-MM-DD) a moment falls on; today by default. */
export const manilaDay = (at: Date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: MANILA, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);

/**
 * Peso input → integer centavos, without floating point: "1,500.50" → 150050, "₱5,000" → 500000.
 * Undefined for anything that isn't a non-negative amount with at most two decimals.
 */
export const parsePesos = (input: string | number | null | undefined): number | undefined => {
  if (input == null) return undefined;
  const cleaned = String(input).replace(/[₱\s,]/g, "").replace(/^PHP/i, "");
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return undefined;
  const centavos = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(centavos) ? centavos : undefined;
};

/** Centavos → the plain peso text an input starts with: 150050 → "1500.50", 500000 → "5000". */
export const pesoInput = (centavos: number) =>
  centavos % 100 === 0 ? String(centavos / 100) : `${Math.floor(centavos / 100)}.${String(centavos % 100).padStart(2, "0")}`;

export const METHOD_LABEL: Record<PaymentMethod, string> = { cash: "Cash", gcash: "GCash", bank: "Bank transfer" };

export const PAYMENT_PILL: Record<OrderPayment, { label: string; tone: IStatusTone }> = {
  unpaid: { label: "Unpaid", tone: "warning" },
  paid: { label: "Paid", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

/** Pickup is only meaningful once paid; an unpaid order has none. */
export const PICKUP_PILL: Record<Exclude<OrderPickup, null>, { label: string; tone: IStatusTone }> = {
  unclaimed: { label: "Not yet ready", tone: "neutral" },
  ready: { label: "Ready for pickup", tone: "brand" },
  partial: { label: "Partially claimed", tone: "warning" },
  claimed: { label: "Claimed", tone: "solidSuccess" },
};

/** "Complete bundle × 1, Cotton T-shirt · M × 2". */
export const linesSummary = (lines: IOrderLine[]) => lines.map((l) => `${l.label} × ${l.quantity}`).join(", ");

export const unitCount = (lines: IOrderLine[]) => lines.reduce((n, l) => n + l.quantity, 0);

/** What is still to be handed over, per part. */
export const remaining = (lines: IOrderLine[]) =>
  lines.flatMap((l) => l.parts.map((p) => ({ ...p, line: l.label, left: p.qty - p.released })));

/**
 * The release request's parts: one entry per allocation, quantities added up, zeros left out —
 * the server refuses repeated allocations that add up to more than is left.
 */
export const releaseParts = (counts: Array<{ allocationId: string; quantity: number }>) => {
  const by = new Map<string, number>();
  for (const c of counts) {
    if (!Number.isInteger(c.quantity) || c.quantity <= 0) continue;
    by.set(c.allocationId, (by.get(c.allocationId) ?? 0) + c.quantity);
  }
  return [...by].map(([allocationId, quantity]) => ({ allocationId, quantity }));
};

/** Someone else acted on the record first (412). */
export const isStale = (error: unknown) => isSpctError(error) && error.status === 412;

export const STALE_MESSAGE = "Someone else updated this order first. It has been reloaded — check it and try again.";

/** A write's refusal, worded for the desk. The API's messages already name the problem; a few need more. */
export const merchErrorMessage = (error: unknown, fallback: string) => {
  if (!isSpctError(error)) return fallback;
  if (error.status === 412) return STALE_MESSAGE;
  // The app forgot the version: a bug, not something the operator did.
  if (error.status === 428) return "The app didn't send this record's version. Reload the page and try again.";
  if (error.code === "invalid" || error.code === "amount_mismatch") {
    const first = error.fields && Object.values(error.fields)[0];
    if (first) return first;
  }
  return spctErrorMessage(error, fallback);
};

/** A plain-text acknowledgment of a paid order, for the buyer's records. Not an official receipt. */
export const receiptText = (order: IOrderDetail, eventTitle = "SPCT Grand Alumni Homecoming") => {
  const payment = order.payments.find((p) => !p.reversedAt);
  const lines = [
    eventTitle,
    "Merchandise payment acknowledgment",
    "",
    `Order:        ${order.number}`,
    `Buyer:        ${order.attendee.name} · Batch ${order.attendee.batch}`,
    `Registration: ${order.attendee.reference}`,
    "",
    "Items",
    ...order.lines.map((l) => `  ${l.label} × ${l.quantity}  ${formatCentavos(l.unitPrice * l.quantity)}`),
    "",
    `Amount:       ${formatCentavos(order.total)}`,
  ];
  if (payment) {
    lines.push(
      `Method:       ${METHOD_LABEL[payment.method]}${payment.reference ? ` · ${payment.reference}` : ""}`,
      `Received by:  ${payment.receivedBy}`,
      `Time (PHT):   ${formatPht(payment.paidAt)}`,
    );
  } else {
    lines.push("Payment:      not recorded");
  }
  lines.push("", "Payment was received outside this portal and recorded by the cashier named above.");
  return lines.join("\r\n");
};

/** Saves text as a file through a temporary link. */
export const downloadText = (filename: string, text: string) => {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** The dialog-level error, unless the form already shows it beside one of its own fields. */
export const errorBesideFields = (error: string | undefined, fields: Record<string, string>, shown: string[]) =>
  error && !shown.some((name) => fields[name]) ? error : undefined;
