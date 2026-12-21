import type { IStatusTone } from "../../common/status/StatusPill";
import type { PaymentMethod } from "../../../models/data/spct/spct.merch.request";
import type { ISettingsPatchRequest } from "../../../models/data/spct/spct.settings.request";
import type { EventState, IEventSettings } from "../../../models/data/spct/spct.settings.response";
import { formatPht, formatPhtClock, MANILA, METHOD_LABEL } from "../../../utils/spct.merch.utils";

/**
 * Event settings as the screen edits them. Times are Manila wall clock ("2027-05-16T15:00"), which
 * the operator types whatever the device's zone; they become instants with +08:00 (Manila has no
 * daylight saving) only when sent. An empty string means "not set".
 */
export interface ISettingsForm {
  online: boolean;
  walk: boolean;
  gate: boolean;
  sales: boolean;
  draw: boolean;
  wall: boolean;
  state: EventState;
  title: string;
  venue: string;
  /** "2027-05-16". */
  startDate: string;
  /** "15:00". */
  startTime: string;
  time_unconfirmed: boolean;
  hostLabel: string;
  theme: string;
  slogan: string;
  online_from: string;
  online_until: string;
  classmate_limit: number | null;
  consent_version: string;
  sales_from: string;
  sales_until: string;
  payment_methods: PaymentMethod[];
  low_stock: number | null;
  require_checkin: boolean;
  repeat_winners: boolean;
}

export type SettingsField = keyof ISettingsForm;
export type SettingsTab = "control" | "general" | "registration" | "merchandise" | "raffle";
export type SettingsErrors = Partial<Record<SettingsField, string>>;

export const SWITCHES = ["online", "walk", "gate", "sales", "draw", "wall"] as const;
export type OperationSwitch = (typeof SWITCHES)[number];

export const TAB_LABEL: Record<SettingsTab, string> = {
  control: "Control panel",
  general: "General",
  registration: "Registration",
  merchandise: "Merchandise",
  raffle: "Raffle",
};

/** v29's note under each tab's title, kept to what the API actually does. */
export const TAB_INFO: Record<SettingsTab, string> = {
  control: "Switches only open things while the event is live. Changes take effect once you confirm them.",
  general:
    "The website, emails and the staff header use these details. Admission is always free: there is no admission price to set.",
  registration: "The window applies to the public registration form. Staff can still add attendees at the desk.",
  merchandise:
    "Payments are recorded in person by cash, GCash or bank transfer; nothing is charged online. Closing orders still allows collection and pickup.",
  raffle: "Batch and registration-source filters are chosen at the raffle desk for each draw. Earlier draws keep the rules they used.",
};

/** Each tab's fields, in screen order (also the order changes are reviewed in). */
export const TAB_FIELDS: Record<SettingsTab, SettingsField[]> = {
  control: ["online", "walk", "gate", "sales", "draw", "wall", "state"],
  general: ["title", "venue", "startDate", "startTime", "time_unconfirmed", "hostLabel", "theme", "slogan"],
  registration: ["online_from", "online_until", "classmate_limit", "consent_version"],
  merchandise: ["sales_from", "sales_until", "payment_methods", "low_stock"],
  raffle: ["require_checkin", "repeat_winners"],
};

export const TABS = Object.keys(TAB_FIELDS) as SettingsTab[];

export const fieldTab = (field: SettingsField): SettingsTab => TABS.find((t) => TAB_FIELDS[t].includes(field)) ?? "control";

export const FIELD_LABEL: Record<SettingsField, string> = {
  online: "Online registration",
  walk: "Walk-in registration",
  gate: "Attendance check-in",
  sales: "Merchandise orders",
  draw: "Raffle draws",
  wall: "Live event display",
  state: "Event state",
  title: "Event name",
  venue: "Venue",
  startDate: "Event date",
  startTime: "Start time",
  time_unconfirmed: "Start time not announced yet",
  hostLabel: "Host batch name",
  theme: "Theme",
  slogan: "Slogan",
  online_from: "Online registration opens",
  online_until: "Online registration closes",
  classmate_limit: "Classmates per registration",
  consent_version: "Consent wording version",
  sales_from: "Orders open",
  sales_until: "Orders close",
  payment_methods: "Payment methods",
  low_stock: "Low stock alert at or below",
  require_checkin: "Require check-in",
  repeat_winners: "Allow repeat winners",
};

/** The caption under each switch. */
export const SWITCH_CAPTION: Partial<Record<SettingsField, string>> = {
  online: "The public registration form, inside the window set under Registration",
  walk: "Registering people at the desk",
  gate: "Every admission station",
  sales: "New reservations, inside the window set under Merchandise",
  draw: "New draws and redraws",
  wall: "Venue screens",
  time_unconfirmed: "The website shows the date only",
  require_checkin: "Only people who have arrived can win",
  repeat_winners: "Off: each person wins at most once",
};

export const STATE_PILL: Record<EventState, { label: string; tone: IStatusTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  live: { label: "Live", tone: "success" },
  closed: { label: "Closed", tone: "warning" },
  archived: { label: "Archived", tone: "neutral" },
};

/** What moving to each state does, as the state picker explains it. */
export const STATE_MOVE: Record<EventState, string> = {
  draft: "Not open to anyone yet.",
  live: "Registration, check-in, orders, draws and the display can open, each by its own switch.",
  closed: "Everything closes. The event can go live again, or be archived.",
  archived: "Permanent: an archived event can't be reopened or changed.",
};

export const PAYMENT_OPTIONS = (Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => ({ value: m, label: METHOD_LABEL[m] }));

// ─── Manila time ─────────────────────────────────────────────────────────────

const MANILA_OFFSET = "+08:00";

const wallParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: MANILA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** An instant as Manila wall time: "2027-05-16T15:00". */
export const toWall = (iso: string) => {
  const p = Object.fromEntries(wallParts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};

/** Manila wall time as the ISO the API wants, offset included. */
export const fromWall = (wall: string) => `${wall}:00${MANILA_OFFSET}`;

// ─── Server ↔ screen ─────────────────────────────────────────────────────────

export const toForm = ({ event, settings: s }: IEventSettings): ISettingsForm => {
  const start = toWall(event.startsAt);
  return {
    online: s.online,
    walk: s.walk,
    gate: s.gate,
    sales: s.sales,
    draw: s.draw,
    wall: s.wall,
    state: event.state,
    title: event.title,
    venue: event.venue,
    startDate: start.slice(0, 10),
    startTime: start.slice(11),
    time_unconfirmed: s.time_unconfirmed,
    hostLabel: event.hostLabel,
    theme: s.theme ?? "",
    slogan: s.slogan ?? "",
    online_from: s.online_from ? toWall(s.online_from) : "",
    online_until: s.online_until ? toWall(s.online_until) : "",
    classmate_limit: s.classmate_limit,
    consent_version: s.consent_version ?? "",
    sales_from: s.sales_from ? toWall(s.sales_from) : "",
    sales_until: s.sales_until ? toWall(s.sales_until) : "",
    payment_methods: [...s.payment_methods],
    low_stock: s.low_stock,
    require_checkin: s.require_checkin,
    repeat_winners: s.repeat_winners,
  };
};

const TEXT_FIELDS: SettingsField[] = ["title", "venue", "hostLabel", "theme", "slogan", "consent_version"];

/** A value as compared and sent: text trimmed, methods in a fixed order. */
const normalize = (field: SettingsField, value: ISettingsForm[SettingsField]) => {
  if (TEXT_FIELDS.includes(field)) return String(value ?? "").trim();
  if (field === "payment_methods") return PAYMENT_OPTIONS.map((o) => o.value).filter((m) => (value as PaymentMethod[]).includes(m));
  return value;
};

export const sameValue = (field: SettingsField, a: ISettingsForm[SettingsField], b: ISettingsForm[SettingsField]) =>
  JSON.stringify(normalize(field, a)) === JSON.stringify(normalize(field, b));

const ALL_FIELDS = TABS.flatMap((t) => TAB_FIELDS[t]);

/** The fields that differ from what the server holds, in screen order. */
export const changedFields = (saved: ISettingsForm, current: ISettingsForm) =>
  ALL_FIELDS.filter((f) => !sameValue(f, saved[f], current[f]));

/** "16 May 2027, 3:00 PM" from Manila wall time. */
const wallText = (wall: string) => formatPht(fromWall(wall));

/** A field's value in words, for the review dialog. */
export const displayValue = (field: SettingsField, form: ISettingsForm): string => {
  const v = form[field];
  if (typeof v === "boolean") return v ? "On" : "Off";
  switch (field) {
    case "state":
      return STATE_PILL[form.state].label;
    case "startDate":
      return form.startDate ? formatPht(fromWall(`${form.startDate}T00:00`)).split(",")[0] : "Not set";
    case "startTime":
      return form.startTime ? formatPhtClock(fromWall(`2000-01-01T${form.startTime}`)) : "Not set";
    case "online_from":
    case "sales_from":
      return v ? wallText(v as string) : "No start (open as soon as switched on)";
    case "online_until":
    case "sales_until":
      return v ? wallText(v as string) : "No end";
    case "payment_methods":
      return (normalize(field, v) as PaymentMethod[]).map((m) => METHOD_LABEL[m]).join(", ") || "None";
    case "classmate_limit":
    case "low_stock":
      return v === null || v === undefined ? "Not set" : String(v);
    default:
      return String(normalize(field, v)) || "Not set";
  }
};

/** Only what changed, shaped as PATCH /settings takes it. */
export const toPatch = (saved: ISettingsForm, current: ISettingsForm): ISettingsPatchRequest => {
  const changed = changedFields(saved, current);
  const event: NonNullable<ISettingsPatchRequest["event"]> = {};
  const settings: NonNullable<ISettingsPatchRequest["settings"]> = {};
  const text = (f: SettingsField) => String(current[f] ?? "").trim();
  for (const f of changed) {
    switch (f) {
      case "title":
      case "venue":
      case "hostLabel":
        event[f] = text(f);
        break;
      case "state":
        event.state = current.state;
        break;
      case "startDate":
      case "startTime":
        event.startsAt = fromWall(`${current.startDate}T${current.startTime}`);
        break;
      case "online_from":
      case "online_until":
      case "sales_from":
      case "sales_until":
        settings[f] = current[f] ? fromWall(current[f]) : null;
        break;
      case "theme":
      case "slogan":
      case "consent_version":
        settings[f] = text(f) || null;
        break;
      case "payment_methods":
        settings.payment_methods = normalize(f, current.payment_methods) as PaymentMethod[];
        break;
      case "classmate_limit":
      case "low_stock":
        settings[f] = current[f] as number;
        break;
      default:
        settings[f] = current[f] as boolean;
    }
  }
  return { ...(Object.keys(event).length ? { event } : {}), ...(Object.keys(settings).length ? { settings } : {}) };
};

// ─── Checks before review ────────────────────────────────────────────────────
// The server checks all of these again; these only spare the operator a round trip.

const LIMITS: Partial<Record<SettingsField, number>> = { title: 120, venue: 160, hostLabel: 80, theme: 80, slogan: 200, consent_version: 40 };
const REQUIRED: Partial<Record<SettingsField, string>> = {
  title: "Enter the event name.",
  venue: "Enter the venue.",
  hostLabel: "Enter the host batch's name.",
  startDate: "Choose the event date.",
  startTime: "Choose a start time.",
};

const wholeIn = (v: number | null, min: number, max: number) => v !== null && Number.isInteger(v) && v >= min && v <= max;

export const validate = (f: ISettingsForm): SettingsErrors => {
  const errors: SettingsErrors = {};
  for (const [field, message] of Object.entries(REQUIRED) as [SettingsField, string][]) {
    if (!String(f[field] ?? "").trim()) errors[field] = message;
  }
  for (const [field, max] of Object.entries(LIMITS) as [SettingsField, number][]) {
    if (!errors[field] && String(f[field] ?? "").trim().length > max) errors[field] = `Keep it to ${max} characters.`;
  }
  if (!wholeIn(f.classmate_limit, 1, 100)) errors.classmate_limit = "Use a whole number from 1 to 100.";
  if (!wholeIn(f.low_stock, 0, 1000)) errors.low_stock = "Use a whole number from 0 to 1000.";
  if (!f.payment_methods.length) errors.payment_methods = "Choose at least one payment method.";
  if (f.online_from && f.online_until && f.online_until <= f.online_from) errors.online_until = "Choose a time after the opening.";
  if (f.sales_from && f.sales_until && f.sales_until <= f.sales_from) errors.sales_until = "Choose a time after the opening.";
  return errors;
};

/** The API's field names ("event.title", "settings.low_stock") as the screen's. */
const SERVER_FIELD: Record<string, SettingsField> = {
  "event.title": "title",
  "event.venue": "venue",
  "event.hostLabel": "hostLabel",
  "event.startsAt": "startDate",
  "event.state": "state",
};

export const fromServerField = (key: string): SettingsField | undefined => {
  if (SERVER_FIELD[key]) return SERVER_FIELD[key];
  const name = key.startsWith("settings.") ? key.slice("settings.".length) : undefined;
  return name && ALL_FIELDS.includes(name as SettingsField) && !SERVER_FIELD[`event.${name}`] ? (name as SettingsField) : undefined;
};

/** The DOM id of a field's control, so errors can be focused and described. */
export const fieldId = (field: SettingsField) => `settings-${field}`;
export const errorId = (field: SettingsField) => `settings-${field}-error`;

// ─── What is open now ────────────────────────────────────────────────────────

export interface IAvailability {
  key: string;
  label: string;
  open: boolean;
  why: string;
}

/**
 * The server's rule (event.ts isOpen): a switch opens something only while the event is live, the
 * switch is on and, for registration and orders, inside the window. Read from saved settings only.
 */
export const availability = (data: IEventSettings, now: number): IAvailability[] => {
  const { event, settings: s } = data;
  const one = (key: string, label: string, on: boolean, from: string | null, until: string | null): IAvailability => {
    if (event.state !== "live") return { key, label, open: false, why: `The event is ${STATE_PILL[event.state].label.toLowerCase()}` };
    if (!on) return { key, label, open: false, why: "Switched off" };
    if (from && now < Date.parse(from)) return { key, label, open: false, why: `Opens ${formatPht(from)}` };
    if (until && now >= Date.parse(until)) return { key, label, open: false, why: `Closed ${formatPht(until)}` };
    return { key, label, open: true, why: until ? `Until ${formatPht(until)}` : "No closing time set" };
  };
  return [
    one("registration", "Registration", s.online, s.online_from, s.online_until),
    one("checkin", "Check-in", s.gate, null, null),
    one("orders", "New orders", s.sales, s.sales_from, s.sales_until),
  ];
};
