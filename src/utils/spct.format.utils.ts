import dayjs from "dayjs";
import type { IStatusTone } from "../components/common/status/StatusPill";
import type { AttendeeStatus, IPersonName, RegistrationSource } from "../models/data/spct/spct.common.model";

/** Each registration status as a pill: word + tone (never colour alone). */
export const ATTENDEE_STATUS: Record<AttendeeStatus, { label: string; tone: IStatusTone }> = {
  active: { label: "Active", tone: "success" },
  review: { label: "Waiting for review", tone: "warning" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  merged: { label: "Merged", tone: "neutral" },
};

export const SOURCE_LABEL: Record<RegistrationSource, string> = {
  online: "Online",
  admin: "Staff-entered",
  walk_in: "Walk-in",
};

const METHOD_LABEL: Record<string, string> = { qr: "QR scan", manual: "Name search", walk_in: "Walk-in" };

/** "qr" → "QR scan"; an unknown method shows as the API sent it. */
export const methodLabel = (method: string) => METHOD_LABEL[method] ?? method.replace(/_/g, " ");

/** "12 Sep 2027, 3:12 PM". */
export const formatDateTime = (iso: string) => dayjs(iso).format("D MMM YYYY, h:mm A");

/** First middle "(maiden)" last suffix — every part the person gave. */
export const fullPersonName = (n: IPersonName) =>
  [n.first, n.middle, n.maiden && `(${n.maiden})`, n.last, n.suffix].filter(Boolean).join(" ");

/** Graduation years the event accepts, newest first, for searchable selects. */
export const BATCH_MIN = 1948;
export const BATCH_MAX = 2027;
export const batchOptions = Array.from({ length: BATCH_MAX - BATCH_MIN + 1 }, (_, i) => {
  const year = BATCH_MAX - i;
  return { value: year, label: String(year) };
});
