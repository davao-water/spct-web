import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";

dayjs.extend(relativeTime);

const pesoFormat = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});

const countFormat = new Intl.NumberFormat("en-PH");

/** "₱1,684,500" — whole pesos, as the design shows amounts. */
export const formatPeso = (value: number) => pesoFormat.format(value);

const centavoFormat = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The v2 API counts money in integer centavos: 500000 → "₱5,000", 12550 → "₱125.50". */
export const formatCentavos = (centavos: number) =>
  centavos % 100 === 0 ? pesoFormat.format(centavos / 100) : centavoFormat.format(centavos / 100);

/** "₱42.1k" — for tight spots such as a delta chip. */
export const formatPesoShort = (value: number) =>
  value >= 1000 ? `₱${(value / 1000).toFixed(1)}k` : formatPeso(value);

/** "1,250". */
export const formatCount = (value: number) => countFormat.format(value);

/** "82.6%" — or "83%" with `digits` 0. A trailing ".0" is dropped. */
export const formatPercent = (part: number, whole: number, digits = 1) => {
  if (!whole) return "0%";
  return `${((part / whole) * 100).toFixed(digits).replace(/\.0+$/, "")}%`;
};

/** "2 min ago" under an hour, then the clock time today, then the date. */
export const formatWhen = (iso: string, now = dayjs()) => {
  const at = dayjs(iso);
  const minutes = now.diff(at, "minute");
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (at.isSame(now, "day")) return at.format("h:mm A");
  return at.format("D MMM YYYY");
};

/** "9:41 PM". */
export const formatClock = (iso: string) => dayjs(iso).format("h:mm A");

/**
 * Whether an event time carries a clock time. A bare date ("2027-05-16")
 * means the day is announced but the time isn't yet, so none is shown.
 */
export const hasClockTime = (iso: string) => iso.includes("T");

/** "Saturday, 11 December 2027". */
export const formatLongDate = (iso: string) => dayjs(iso).format("dddd, D MMMM YYYY");

/** "12 Sep 2027". */
export const formatShortDate = (iso: string) => dayjs(iso).format("D MMM YYYY");

/** "3 days ago". */
export const formatFromNow = (iso: string) => dayjs(iso).fromNow();

/** "RS" from "Raymond Sunga", "MD" from "Mark Dela Peña": the first two words. */
export const nameInitials = (fullName: string) => {
  const [first = "", second = ""] = fullName.trim().split(/\s+/);
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
};
