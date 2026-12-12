import { PaymentMethodEnum } from "../enums/payment.method.enum";
import type {
  IDepartment,
  IGuestRelationship,
  IMeal,
} from "../models/data/registrant/registrant.response";

/** The database's codes as the forms and tables word them. */
export const RELATIONSHIPS: { value: IGuestRelationship; label: string }[] = [
  { value: "spouse_partner", label: "Spouse/Partner" },
  { value: "child", label: "Child" },
  { value: "sibling", label: "Sibling" },
  { value: "parent", label: "Parent" },
  { value: "friend", label: "Friend" },
  { value: "other", label: "Other" },
];

export const MEALS: { value: IMeal; label: string }[] = [
  { value: "regular", label: "Regular" },
  { value: "vegetarian", label: "Vegetarian" },
  { value: "no_pork", label: "No pork" },
];

export const DEPARTMENTS: { value: IDepartment; label: string }[] = [
  { value: "elementary", label: "Elementary" },
  { value: "high_school", label: "High School" },
  { value: "senior_high", label: "Senior High School" },
  { value: "college", label: "College" },
];

export const PAYMENT_METHODS: { value: PaymentMethodEnum; label: string }[] = [
  { value: PaymentMethodEnum.Cash, label: "Cash" },
  { value: PaymentMethodEnum.GCash, label: "GCash" },
  { value: PaymentMethodEnum.Maya, label: "Maya" },
  { value: PaymentMethodEnum.Bank, label: "Bank deposit" },
];

const labelOf = <T extends string>(options: { value: T; label: string }[], value?: T) =>
  options.find((o) => o.value === value)?.label;

export const relationshipLabel = (value?: IGuestRelationship) => labelOf(RELATIONSHIPS, value) ?? "—";
export const mealLabel = (value?: IMeal) => labelOf(MEALS, value) ?? "—";
export const departmentLabel = (value?: IDepartment) => labelOf(DEPARTMENTS, value) ?? "—";
export const methodLabel = (value?: PaymentMethodEnum) => labelOf(PAYMENT_METHODS, value) ?? value ?? "—";

export type IActivityTone = "success" | "warning" | "error" | "brand" | "neutral";

/** A registrant's history, worded: audit keys from 09_admin_registrants.sql and 05's payment review. */
const ACTIVITY: Record<string, { title: string; tone: IActivityTone }> = {
  registered: { title: "Registered", tone: "success" },
  payment_submitted: { title: "Payment submitted", tone: "warning" },
  verified_payment: { title: "Payment verified", tone: "success" },
  rejected_payment: { title: "Payment rejected", tone: "error" },
  recorded_payment: { title: "Payment recorded", tone: "success" },
  waived_payment: { title: "Fee waived", tone: "brand" },
  refund_pending: { title: "Refund pending", tone: "warning" },
  refunded: { title: "Refunded", tone: "neutral" },
  created: { title: "Added by staff", tone: "brand" },
  updated: { title: "Details edited", tone: "neutral" },
  confirmed: { title: "Registration confirmed", tone: "success" },
  cancelled: { title: "Registration cancelled", tone: "error" },
  reinstated: { title: "Registration reinstated", tone: "brand" },
  guest_added: { title: "Guest added", tone: "neutral" },
  guest_updated: { title: "Guest edited", tone: "neutral" },
  guest_removed: { title: "Guest removed", tone: "neutral" },
  note: { title: "Note", tone: "brand" },
};

/** Unknown keys (another screen's audit action) read as words: "override_check_in" → "Override check in". */
export const activityLabel = (action: string) =>
  ACTIVITY[action] ?? {
    title: action.charAt(0).toUpperCase() + action.slice(1).replace(/_/g, " "),
    tone: "neutral" as IActivityTone,
  };
