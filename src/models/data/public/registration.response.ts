import type { PaymentMethodEnum } from "../../../enums/payment.method.enum";

/**
 * Where the registrant's payment stands, as they see it. `unpaid` is a
 * registration with no proof sent yet.
 */
export type IMyPaymentStatus = "unpaid" | "pending" | "verified" | "rejected";

/** A registrant's own record, for the event pass and My Registration. */
export interface IMyRegistrationResponse {
  referenceNo: string;
  firstName: string;
  fullName: string;
  email: string;
  /** "r••••@gmail.com" — shown where an address is echoed back. */
  maskedEmail: string;
  phone: string;
  city: string;
  batch: number;
  typeName: string;
  guests: string[];
  amountDue: number;
  amountPaid: number;
  method?: PaymentMethodEnum;
  paymentStatus: IMyPaymentStatus;
  /** Staff's reason, when a payment was rejected. */
  staffNote?: string;
  checkedIn: boolean;
  event: { title: string; theme: string; startsAt: string; venue: string; venueArea: string; motto: string };
}

/** A new registration: its record and a session to open My Registration with. */
export interface IRegistrationSubmitResponse {
  registration: IMyRegistrationResponse;
  accessToken: string;
}

export interface IDuplicateCheckResponse {
  possibleDuplicate: boolean;
}

export interface ISignInLinkResponse {
  /** The address as shown back ("r••••@gmail.com"). */
  maskedEmail: string;
  /** How long the link works, in minutes. */
  validMinutes: number;
  /**
   * Mock only: the token the emailed link would carry, so the link can be
   * opened without an inbox. A real API never returns it.
   */
  previewToken?: string;
}
