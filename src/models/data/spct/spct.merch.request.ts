/** One line of an order: a product, how many, and one variant per part (a bundle has several parts). */
export interface IOrderItemRequest {
  productId: string;
  quantity: number;
  skuIds: string[];
}

/** One attendee's order. `quotedTotal` is what the person saw; a changed price is refused with `price_changed`. */
export interface IOrderRequest {
  attendeeId: string;
  items: IOrderItemRequest[];
  quotedTotal: number;
}

export type PaymentMethod = "cash" | "gcash" | "bank";

/** Exactly the order total, received offline. A reference is required for GCash and bank transfers. */
export interface IPaymentRequest {
  method: PaymentMethod;
  reference?: string;
  amount: number;
}

export interface IReleaseRequest {
  /** The buyer, or the representative they sent. */
  recipient: string;
  parts: Array<{ allocationId: string; quantity: number }>;
}

export interface ICashCountRequest {
  /** Manila business day, YYYY-MM-DD. */
  day: string;
  /** Centavos counted. */
  counted: number;
  /** Required when the count differs from the expected amount. */
  note?: string;
  /** Another cashier's drawer (needs the "all" permission). */
  cashierId?: string;
}

export interface IStockAdjustRequest {
  delta: number;
  reason: string;
}

export interface IProductCreateRequest {
  code: string;
  name: string;
  category: string;
  /** Centavos. */
  price: number;
  description?: string;
  listed?: boolean;
  /** Sizes or options; defaults to ["Standard"]. */
  variants?: string[];
}

export interface IProductUpdateRequest {
  name?: string;
  category?: string;
  price?: number;
  description?: string | null;
  listed?: boolean;
  addVariants?: string[];
}

export type OrderStatusFilter = "unpaid" | "paid" | "cancelled" | "unclaimed" | "ready" | "partial" | "claimed";

export interface IOrderListRequest {
  page: number;
  pageSize: 10 | 20 | 50 | 100;
  q?: string;
  batch?: number;
  status?: OrderStatusFilter;
  sort?: "created" | "number" | "total" | "name" | "batch";
  direction?: "asc" | "desc";
  from?: string;
  through?: string;
}

export interface ICollectionListRequest {
  page: number;
  pageSize: 10 | 20 | 50 | 100;
  q?: string;
  /** A method, "reversed" or "active". */
  status?: PaymentMethod | "reversed" | "active";
  cashierId?: string;
  from?: string;
  through?: string;
  sort?: "paid" | "amount" | "method" | "number";
  direction?: "asc" | "desc";
}

export interface IStockListRequest {
  page: number;
  pageSize: 10 | 20 | 50 | 100;
  q?: string;
  status?: "low" | "out" | "available" | "mismatch";
  sort?: "product" | "available" | "onHand" | "reserved";
  direction?: "asc" | "desc";
}
