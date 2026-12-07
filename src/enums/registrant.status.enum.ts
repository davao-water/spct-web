/** Where a registration stands, from payment proof to the gate. */
export const RegistrantStatusEnum = {
  PendingVerification: "pending_verification",
  Verified: "verified",
  CheckedIn: "checked_in",
  Rejected: "rejected",
} as const;

export type RegistrantStatusEnum =
  (typeof RegistrantStatusEnum)[keyof typeof RegistrantStatusEnum];
