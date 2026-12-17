import type { IPersonName } from "./spct.common.model";

/** POST /registrations (and POST /attendees for staff, where email and phone may be left out). */
export interface IRegistrationRequest {
  contact: { name: IPersonName; batch: number; email?: string; phone?: string };
  attending: boolean;
  /** Omit when there are none: the contract allows 1–100 when present. */
  classmates?: IPersonName[];
  consentVersion: string;
  authorized: true;
  updates: boolean;
}

export interface ICodeRequest {
  reference: string;
  email: string;
}

export interface IVerifyRequest {
  challengeId: string;
  code: string;
}

export interface IReasonRequest {
  reason: string;
}
