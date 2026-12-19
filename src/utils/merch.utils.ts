import type { IOrderItemRequest } from "../models/data/spct/spct.merch.request";
import type { ICatalogProduct, IOrderSummary } from "../models/data/spct/spct.merch.response";

/** The API takes 1–20 of one item per line. */
export const MAX_QUANTITY = 20;

export const MERCH_CATEGORIES = [
  { key: "Bundles", intro: "Choose a set for one donation." },
  { key: "Apparel", intro: "Sizes and availability will be confirmed by the organizers." },
  { key: "Accessories", intro: "Individual items for campus and everyday use." },
] as const;

/** Something chosen but not yet ordered: the bag's lines and the registration's merchandise lines. */
export interface IMerchChoice {
  productId: string;
  /** One per part, in the catalog's part order. */
  skuIds: string[];
  quantity: number;
  /** As shown when it was chosen, so the line still reads if the catalog changes. */
  name: string;
  /** Centavos, as shown when it was chosen. */
  price: number;
  /** "Size M", or "Cotton T-shirt: M" for a bundle; empty when nothing needed choosing. */
  sizes: string;
}

/** The parts a person picks for: those with more than one variant ("Standard" items need no choice). */
export const choiceParts = (product: ICatalogProduct) => product.options.filter((o) => o.variants.length > 1);

/** One SKU per part: the only variant where there is no choice, the chosen one otherwise. */
export const skuIdsFor = (product: ICatalogProduct, chosen: Record<string, string | undefined>) =>
  product.options.map((o) => (o.variants.length === 1 ? o.variants[0].skuId : chosen[o.productId]));

/** "Size M" for a single item, "Cotton T-shirt: M" for each sized part of a bundle. */
export const sizesText = (product: ICatalogProduct, skuIds: string[]) =>
  choiceParts(product)
    .map((o) => {
      const v = o.variants.find((x) => skuIds.includes(x.skuId));
      if (!v) return "";
      return product.kind === "item" ? `Size ${v.label}` : `${o.name}: ${v.label}`;
    })
    .filter(Boolean)
    .join(" · ");

const itemKey = (productId: string, skuIds: string[]) => `${productId}|${[...skuIds].sort().join(",")}`;

/** Same product with the same sizes: the API wants one line with a larger quantity, not two lines. */
export const sameItem = (a: Pick<IMerchChoice, "productId" | "skuIds">, b: Pick<IMerchChoice, "productId" | "skuIds">) =>
  itemKey(a.productId, a.skuIds) === itemKey(b.productId, b.skuIds);

/** Why a chosen line can't be reserved as it stands, judged against the live catalog; "" when it can. */
export const choiceProblem = (choice: Pick<IMerchChoice, "productId" | "skuIds">, products: ICatalogProduct[] | undefined) => {
  if (!products) return "";
  const product = products.find((p) => p.id === choice.productId);
  if (!product) return "No longer offered.";
  for (const option of product.options) {
    const variant = option.variants.find((v) => choice.skuIds.includes(v.skuId));
    if (!variant) return "Choose the size again.";
    if (!variant.available) return variant.label === "Standard" ? `Sold out: ${option.name}.` : `Sold out: ${option.name}, ${variant.label}.`;
  }
  return "";
};

/** The order body's items: identical lines merged (capped at the per-line limit). */
export const orderItems = (lines: IMerchChoice[]): IOrderItemRequest[] => {
  const merged: IOrderItemRequest[] = [];
  for (const line of lines) {
    const found = merged.find((m) => sameItem(m, line));
    if (found) found.quantity = Math.min(MAX_QUANTITY, found.quantity + line.quantity);
    else merged.push({ productId: line.productId, quantity: line.quantity, skuIds: [...line.skuIds] });
  }
  return merged;
};

/** What the person saw: the prices shown beside the lines, times their quantities (after merging). */
export const quotedTotal = (lines: IMerchChoice[]) =>
  orderItems(lines).reduce((total, item) => total + (lines.find((l) => sameItem(l, item))?.price ?? 0) * item.quantity, 0);

export const choicesTotal = (lines: IMerchChoice[]) => lines.reduce((t, l) => t + l.price * l.quantity, 0);
export const choicesCount = (lines: IMerchChoice[]) => lines.reduce((n, l) => n + l.quantity, 0);

const PAYMENT: Record<IOrderSummary["payment"], string> = { unpaid: "Unpaid", paid: "Paid", cancelled: "Cancelled" };
const PICKUP: Record<NonNullable<IOrderSummary["pickup"]>, string> = {
  unclaimed: "Unclaimed",
  ready: "Ready for pickup",
  partial: "Partly claimed",
  claimed: "Claimed",
};

/** "Unpaid · Unclaimed", "Paid · Ready for pickup", "Cancelled". */
export const orderStatusLabel = (order: Pick<IOrderSummary, "payment" | "pickup">) =>
  order.payment === "cancelled" ? PAYMENT.cancelled : `${PAYMENT[order.payment]} · ${PICKUP[order.pickup ?? "unclaimed"]}`;

/** For matching a person typed into the form with the API's attendee: case, accents and spacing ignored. */
export const comparableName = (name: string) =>
  name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export const pieces = (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`;
export const itemsCount = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;
