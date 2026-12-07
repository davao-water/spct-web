/** How a registrant paid. GCash, Maya and Bank leave a receipt to verify. */
export const PaymentMethodEnum = {
  GCash: "GCash",
  Maya: "Maya",
  Bank: "Bank",
  Cash: "Cash",
} as const;

export type PaymentMethodEnum =
  (typeof PaymentMethodEnum)[keyof typeof PaymentMethodEnum];
