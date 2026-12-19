import type { PaymentMethod } from "./spct.merch.request";

/** All money is integer centavos: ₱5,000 is 500000. */

export interface ICatalogVariant {
  skuId: string;
  /** "M", "XL" or "Standard" for a one-option item. */
  label: string;
  available: boolean;
  low: boolean;
  /** Staff only. */
  free?: number;
  onHand?: number;
  reserved?: number;
}

/** A part to choose a variant for. A single item lists itself as its only part. */
export interface ICatalogOption {
  productId: string;
  name: string;
  qty: number;
  variants: ICatalogVariant[];
}

export interface ICatalogProduct {
  id: string;
  code: string;
  name: string;
  category: string;
  price: number;
  description?: string;
  image?: string;
  kind: "bundle" | "item";
  options: ICatalogOption[];
  /** Every part has at least one available variant. */
  available: boolean;
  /** Staff only. */
  listed?: boolean;
  version?: number;
}

export interface ICatalogResponse {
  salesOpen: boolean;
  methods: PaymentMethod[];
  products: ICatalogProduct[];
  /** Staff only. */
  lowStock?: number;
}

export type OrderPayment = "unpaid" | "paid" | "cancelled";
export type OrderPickup = "unclaimed" | "ready" | "partial" | "claimed" | null;

export interface IOrderPart {
  allocationId: string;
  skuId: string;
  label: string;
  qty: number;
  released: number;
}

export interface IOrderLine {
  id: string;
  label: string;
  quantity: number;
  unitPrice: number;
  parts: IOrderPart[];
}

export interface IOrderSummary {
  id: string;
  number: string;
  attendeeId: string;
  total: number;
  payment: OrderPayment;
  pickup: OrderPickup;
  ready: boolean;
  createdAt: string;
  version: number;
  lines: IOrderLine[];
}

export interface IOrderRow extends IOrderSummary {
  attendee: { id: string; name: string; batch: number };
  paidAt?: string;
  receivedBy?: string;
}

export interface IOrderPaymentRecord {
  id: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  paidAt: string;
  receivedBy: string;
  reversedAt?: string;
  reversedBy?: string;
  reason?: string;
}

export interface IOrderRelease {
  id: string;
  recipient: string;
  releasedBy: string;
  releasedAt: string;
  undoAt?: string;
  undoBy?: string;
  reason?: string;
  lines: Array<{ allocationId: string; label: string; qty: number }>;
}

/** The whole order: lines, every payment (reversed ones kept) and every handover (undone ones kept). */
export interface IOrderDetail extends IOrderSummary {
  attendee: { id: string; name: string; batch: number; status: string; reference: string };
  createdBy?: string;
  readyAt?: string;
  readyBy?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  cancelReason?: string;
  payments: IOrderPaymentRecord[];
  releases: IOrderRelease[];
}

/** A write's result. `version` is what the next If-Match must carry. */
export interface IOrderWriteResult {
  number: string;
  total?: number;
  payment?: OrderPayment;
  pickup?: OrderPickup;
  paymentId?: string;
  releaseId?: string;
  amount?: number;
}

export interface IBuyer {
  id: string;
  name: string;
  batch: number;
  status: string;
  reference: string;
  orders: number;
}

export interface IPassLookup {
  attendee: { id: string; name: string; batch: number; status: string };
  orders: IOrderSummary[];
}

export interface ICollectionRow {
  id: string;
  orderId: string;
  number: string;
  attendee: { name: string; batch: number };
  amount: number;
  method: PaymentMethod;
  reference?: string;
  paidAt: string;
  /** Manila business day, YYYY-MM-DD. */
  businessDay: string;
  receivedBy: { id: string; name: string };
  reversedAt?: string;
  reversedBy?: string;
  reason?: string;
}

export interface IMethodTotals {
  gross: number;
  reversed: number;
  net: number;
  count: number;
}

export interface ICashCount {
  id: string;
  expected: number;
  counted: number;
  variance: number;
  note?: string;
  recordedBy: string;
  at: string;
}

export interface ICashierDay {
  id: string;
  name: string;
  /** Expected physical cash is `cash.net`. */
  cash: IMethodTotals;
  other: IMethodTotals;
  /** Newest first; a correction is a later count. */
  counts: ICashCount[];
}

/** One Manila business day. Reversals count on the day they were posted. */
export interface ICollectionsSummary {
  day: string;
  zone: string;
  methods: Record<PaymentMethod, IMethodTotals>;
  totals: IMethodTotals;
  cashiers: ICashierDay[];
}

export interface ICashCountResult {
  day: string;
  expected: number;
  counted: number;
  variance: number;
}

export interface IStockRow {
  id: string;
  productId: string;
  code: string;
  label: string;
  product: string;
  variant: string;
  category: string;
  listed: boolean;
  onHand: number;
  reserved: number;
  released: number;
  available: number;
  low: boolean;
  /** Counters equal the sum of their stock movements. */
  reconciled: boolean;
  version: number;
}

export interface IStockAdjustResult {
  onHand: number;
  reserved: number;
  available: number;
}

export interface IMerchDashboard {
  orders: number;
  unpaid: number;
  paid: number;
  ready: number;
  partial: number;
  claimed: number;
}
