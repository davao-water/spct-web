import type { IStatusTone } from "../components/common/status/StatusPill";
import { RegistrantStatusEnum } from "../enums/registrant.status.enum";
import type { IPaymentStatus, IRegistrationStatus } from "../models/data/registrant/registrant.response";

/** How each registration status reads and looks wherever it is shown. */
export const REGISTRANT_STATUS: Record<
  RegistrantStatusEnum,
  { label: string; tone: IStatusTone }
> = {
  [RegistrantStatusEnum.PendingVerification]: { label: "Pending Verification", tone: "warning" },
  [RegistrantStatusEnum.Verified]: { label: "Verified", tone: "success" },
  [RegistrantStatusEnum.CheckedIn]: { label: "Checked-In", tone: "solidSuccess" },
  [RegistrantStatusEnum.Rejected]: { label: "Rejected", tone: "error" },
};

/** The registration's own status (Registration column, record header). */
export const REGISTRATION_STATUS: Record<IRegistrationStatus, { label: string; tone: IStatusTone }> = {
  pending: { label: "Pending", tone: "warning" },
  confirmed: { label: "Confirmed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

/** Where the money stands (Payment column, record header). */
export const PAYMENT_STATUS: Record<IPaymentStatus, { label: string; tone: IStatusTone }> = {
  unpaid: { label: "Unpaid", tone: "neutral" },
  cash_pending: { label: "Cash · not logged", tone: "warning" },
  waived: { label: "Waived", tone: "brand" },
  pending_verification: { label: "Pending verification", tone: "warning" },
  verified: { label: "Verified", tone: "success" },
  rejected: { label: "Rejected", tone: "error" },
  refund_pending: { label: "Refund pending", tone: "warning" },
  refunded: { label: "Refunded", tone: "neutral" },
};

/** Check-in as a status: the finished state is the solid pill. */
export const checkInStatus = (checkedInAt?: string): { label: string; tone: IStatusTone } =>
  checkedInAt ? { label: "Checked in", tone: "solidSuccess" } : { label: "Not checked in", tone: "neutral" };
