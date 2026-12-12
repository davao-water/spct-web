import type { PaymentMethodEnum } from "../../../enums/payment.method.enum";
import type { IRegistrationTypeResponse } from "./site.response";

export interface IGuestRequest {
  name: string;
  relationship: string;
  meal: string;
  mobile?: string;
}

/** A payment the registrant reports: what they sent and the proof. */
export interface IPaymentReportRequest {
  method: PaymentMethodEnum;
  reference: string;
  /** ISO date. */
  paidOn: string;
  amount: number;
  receiptFileName: string;
  /** Where the receipt was uploaded ("incoming/…" in the payment-proofs bucket). */
  receiptPath?: string;
}

/** The finished registration form. */
export interface IRegistrationSubmitRequest {
  eventId: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  suffix?: string;
  email: string;
  countryCode: string;
  mobile: string;
  city: string;
  country: string;
  batch: number;
  department: string;
  program: string;
  studentNo?: string;
  section: string;
  nickname?: string;
  showOnBatch: boolean;
  type: IRegistrationTypeResponse["id"];
  shirtSize: string;
  meal: string;
  accessibility?: string;
  instructions?: string;
  guests: IGuestRequest[];
  /** Absent when they chose "I'll pay later". */
  payment?: IPaymentReportRequest;
  consents: { privacy: boolean; terms: boolean; data: boolean };
}

export interface IDuplicateCheckRequest {
  eventId: string;
  email: string;
}

export interface ISignInLinkRequest {
  eventId: string;
  email: string;
}
