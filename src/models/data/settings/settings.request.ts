import type {
  IEventSettingsResponse,
  IPaymentMethodSetting,
  IPermissionMatrix,
  IRegistrationSettingsResponse,
  IRegistrationTypeSetting,
} from "./settings.response";

/** Leave `id` out to create. */
interface ISave {
  id?: string;
}

export interface IEventSettingsSaveRequest extends Omit<IEventSettingsResponse, "logo"> {
  /** "branding/file.png"; empty removes the logo. */
  logoPath?: string;
}

export type IRegistrationSettingsSaveRequest = Omit<IRegistrationSettingsResponse, "types" | "methods">;

export interface IRegistrationTypeSaveRequest extends Omit<IRegistrationTypeSetting, "id">, ISave {
  eventId: string;
}

export interface IPaymentMethodSaveRequest extends Omit<IPaymentMethodSetting, "id">, ISave {
  eventId: string;
}

/** Invites with `email`; an existing member keeps theirs. */
export interface IStaffSaveRequest extends ISave {
  fullName: string;
  email: string;
  roleId: string;
}

export interface IStaffStatusRequest {
  id: string;
  /** Turning access back on makes a member active, or invited if they never signed in. */
  enabled: boolean;
}

export interface IRoleSaveRequest extends ISave {
  name: string;
  description?: string;
  permissions: IPermissionMatrix;
}

export interface IAuditLogRequest {
  eventId: string;
  page: number;
  pageSize: number;
  search?: string;
  staffId?: string;
  action?: string;
  recordType?: string;
  /** ISO times; either may be left open. */
  from?: string;
  to?: string;
}

export interface IEventCreateRequest {
  name: string;
  theme?: string;
  /** "2027-12-11". */
  date: string;
  venue?: string;
}
