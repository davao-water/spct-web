import dayjs, { type Dayjs } from "dayjs";
import type { IStatusTone } from "../../common/status/StatusPill";
import type { CommAudienceKind, CommKind, ICommAudience } from "../../../models/data/spct/spct.comm.request";
import type { CampaignStatus, DeliveryCounts, DeliveryStatus, IPreviewRecipient } from "../../../models/data/spct/spct.comm.response";
import { isSpctError } from "../../../utils/spct.error.utils";
import { MANILA } from "../../../utils/spct.merch.utils";

/** In the server's order (handlers/communications.ts KINDS). */
export const KINDS: CommKind[] = ["invitation", "registration", "qr", "pickup", "payment", "raffle", "update"];

export const KIND_LABEL: Record<CommKind, string> = {
  invitation: "Homecoming invitation",
  registration: "Registration confirmation",
  qr: "QR pass",
  pickup: "Pickup reminder",
  payment: "Payment reminder",
  raffle: "Raffle notice",
  update: "Event update",
};

/** What each template is for, and the rule the server applies to it. */
export const KIND_NOTE: Record<CommKind, string> = {
  invitation: "News: only groups that agreed to receive updates.",
  registration: "About the person’s own registration.",
  qr: "Personal: never to an address someone else also uses.",
  pickup: "Personal: only people with merchandise ready for pickup.",
  payment: "Personal: only people with an unpaid order.",
  raffle: "Personal: only people with an unclaimed prize.",
  update: "News: only groups that agreed to receive updates.",
};

/** The audience a template usually goes to (v29's defaults). */
export const KIND_AUDIENCE: Record<CommKind, CommAudienceKind> = {
  invitation: "all",
  registration: "all",
  qr: "all",
  pickup: "ready",
  payment: "unpaid",
  raffle: "winners",
  update: "all",
};

/**
 * Templates that may carry the person's QR pass: copies about the person themselves. A pass never
 * rides on news, which goes to whole groups.
 */
export const PASS_KINDS: CommKind[] = ["registration", "qr", "pickup", "raffle"];

export const AUDIENCES: CommAudienceKind[] = ["all", "awaiting", "checked_in", "unpaid", "ready", "winners", "individual"];

export const AUDIENCE_LABEL: Record<CommAudienceKind, string> = {
  all: "All registrants",
  awaiting: "Awaiting check-in",
  checked_in: "Checked in",
  unpaid: "Unpaid orders",
  ready: "Ready for pickup",
  winners: "Raffle winners",
  individual: "One person",
};

/** "Ready for pickup · Batch 2002"; one person shows as "One person" (the name isn't on the row). */
export const audienceText = (a: ICommAudience) => `${AUDIENCE_LABEL[a.kind] ?? a.kind}${a.batch ? ` · Batch ${a.batch}` : ""}`;

/** The server's tokens (TOKENS), in the order the chips show. */
export const TOKENS = ["name", "reference", "batch", "event", "date", "time", "venue", "host"] as const;

export const TOKEN_HINT: Record<(typeof TOKENS)[number], string> = {
  name: "The person’s name",
  reference: "Their registration reference",
  batch: "Their batch year",
  event: "The event’s title",
  date: "The event date",
  time: "The start time, or “time to be announced”",
  venue: "The venue",
  host: "The host batch",
};

/** The first {word} that isn't a token, as the server would refuse it; undefined when all are known. */
export const unknownToken = (value: string | undefined) => {
  for (const m of value?.matchAll(/\{([^{}]*)\}/g) ?? []) {
    if (!(TOKENS as readonly string[]).includes(m[1])) return `{${m[1]}} isn’t a token. Use ${TOKENS.map((t) => `{${t}}`).join(", ")}.`;
  }
  return undefined;
};

export const CAMPAIGN_PILL: Record<CampaignStatus, { label: string; tone: IStatusTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  scheduled: { label: "Scheduled", tone: "brand" },
  sending: { label: "Sending", tone: "warning" },
  sent: { label: "Sent", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const CAMPAIGN_STATUSES: CampaignStatus[] = ["draft", "scheduled", "sending", "sent", "cancelled"];

export const DELIVERY_PILL: Record<DeliveryStatus, { label: string; tone: IStatusTone }> = {
  queued: { label: "Queued", tone: "neutral" },
  sending: { label: "Sending", tone: "warning" },
  sent: { label: "Sent", tone: "success" },
  skipped: { label: "Skipped", tone: "neutral" },
  failed: { label: "Failed", tone: "error" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  bounced: { label: "Bounced", tone: "error" },
  blocked: { label: "Blocked", tone: "error" },
  spam: { label: "Marked as spam", tone: "error" },
  unsubscribed: { label: "Unsubscribed", tone: "warning" },
};

export const deliveryPill = (s: string) => DELIVERY_PILL[s as DeliveryStatus] ?? { label: s, tone: "neutral" as IStatusTone };

export const DELIVERY_STATUSES = Object.keys(DELIVERY_PILL) as DeliveryStatus[];

/** "12 sent · 3 skipped" from the server's per-state counts, in a fixed order. */
export const countsText = (counts: DeliveryCounts) => {
  const parts = DELIVERY_STATUSES.filter((s) => (counts[s] ?? 0) > 0).map((s) => `${counts[s]} ${DELIVERY_PILL[s].label.toLowerCase()}`);
  return parts.length ? parts.join(" · ") : "No copies yet";
};

/** The exclusion reasons with how many people each covers, largest first. */
export const groupReasons = (recipients: IPreviewRecipient[]) => {
  const map = new Map<string, number>();
  for (const r of recipients) if (r.reason) map.set(r.reason, (map.get(r.reason) ?? 0) + 1);
  return [...map.entries()].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason));
};

/** What each exclusion means, for the reviewer. Unknown reasons show as the server words them. */
export const REASON_HINT: Record<string, string> = {
  "Duplicate review": "Their registration waits for a duplicate check.",
  "Registration cancelled": "The registration is no longer active.",
  "No email address": "Neither the person nor their group contact gave an email.",
  "Address suppressed": "Mail to this address bounced or was refused before.",
  "No consent to news": "Their group didn’t agree to receive updates.",
  "Shared email": "Another person uses the same address, so a personal copy can’t go there.",
  "No current pass": "They have no pass to attach.",
  "No pickup pending": "Nothing of theirs is ready for pickup.",
  "No unpaid order": "They have no unpaid order.",
  "No active award": "They have no unclaimed prize.",
  "Repeated email": "One copy of a general message per address.",
};

// ─── Manila time ─────────────────────────────────────────────────────────────

/** Manila is UTC+8 all year (no daylight saving), so a fixed offset is exact. */
const MANILA_OFFSET = "+08:00";

/**
 * A picked date and time, read as Manila wall-clock whatever the device's zone, as ISO with its
 * offset ("2027-05-10T09:00:00+08:00").
 */
export const manilaToIso = (d: Dayjs) => `${d.format("YYYY-MM-DDTHH:mm")}:00${MANILA_OFFSET}`;

const manilaParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: MANILA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** An instant as a picker value showing its Manila wall-clock time. */
export const isoToManila = (iso: string) => {
  const p = Object.fromEntries(manilaParts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return dayjs(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`);
};

/** Now, as Manila wall-clock, for comparing with picker values. */
export const manilaNow = () => isoToManila(new Date().toISOString());

// ─── Errors ──────────────────────────────────────────────────────────────────

export const isConflict = (error: unknown, code: string) => isSpctError(error) && error.status === 409 && error.code === code;

export const AUDIENCE_CHANGED =
  "The recipients or the message changed since this review. The review below has been reloaded — check it again before approving.";

export const ALREADY_SENT = "Every copy of this message was already handed to the mail service, so nothing is left to cancel. Copies already sent stay sent.";
