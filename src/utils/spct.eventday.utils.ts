import type { IStatusTone } from "../components/common/status/StatusPill";
import type {
  IncidentPriority, IncidentStatus, IOperationHistoryEntry, IOperationsSummary, StationStatus,
} from "../models/data/spct/spct.eventday.response";
import { formatPht, manilaDay } from "./spct.merch.utils";

export const STATION_STATUSES: StationStatus[] = ["Unverified", "Ready", "Needs support", "Closed"];
export const PRIORITIES: IncidentPriority[] = ["Normal", "High", "Urgent"];
export const INCIDENT_STATUSES: IncidentStatus[] = ["Open", "In progress", "Resolved"];

/** Location "Venue": an incident not tied to a station. */
export const VENUE = "venue";

export const STATION_PILL: Record<StationStatus, IStatusTone> = {
  Unverified: "warning",
  Ready: "success",
  "Needs support": "error",
  Closed: "neutral",
};

export const PRIORITY_PILL: Record<IncidentPriority, IStatusTone> = { Normal: "neutral", High: "warning", Urgent: "error" };

export const INCIDENT_PILL: Record<IncidentStatus, IStatusTone> = { Open: "warning", "In progress": "brand", Resolved: "success" };

export const stationTone = (s: string) => STATION_PILL[s as StationStatus] ?? "neutral";
export const priorityTone = (p: string | null) => (p ? (PRIORITY_PILL[p as IncidentPriority] ?? "neutral") : "neutral");
export const incidentTone = (s: string) => INCIDENT_PILL[s as IncidentStatus] ?? "neutral";

const ACTIONS: Record<string, string> = {
  "incident.logged": "Logged",
  "incident.updated": "Updated",
  "incident.resolved": "Resolved",
  "check.confirmed": "Confirmed",
  "check.reopened": "Reopened",
  "handover.noted": "Shift note",
  "station.updated": "Station updated",
};

/** "incident.resolved" → "Resolved". */
export const historyAction = (action: string) => ACTIONS[action] ?? action.split(".").pop()!.replace(/_/g, " ");

/** "High · Ben · Main entrance": what the record said after this change (the status shows as a pill). */
export const historyFacts = (h: IOperationHistoryEntry, stationLabel: (id: string | null | undefined) => string) =>
  [
    h.priority,
    h.ownerLabel,
    "stationId" in h ? stationLabel(h.stationId as string | null) : undefined,
  ]
    .filter(Boolean)
    .join(" · ");

/** The event date in Manila, e.g. "16 May 2027". */
export const eventDate = (iso: string) => formatPht(iso).split(",")[0];

/**
 * The private shift summary, as plain text: what v29's handover shows and downloads. Built only
 * from the summary the server returned (and audited when downloaded).
 */
export const shiftSummaryText = (s: IOperationsSummary) => {
  const stations = s.stations.length;
  const checks = s.checks.length;
  const lines = [
    s.event.title,
    `${formatPht(s.generatedAt)} PHT · ${s.generatedBy}`,
    "Normal operations · station updates are manual",
    `${s.ready}/${stations} stations ready · ${s.checksDone}/${checks} checks complete`,
    `${s.present} checked in of ${s.active} active registrations`,
    `${s.awaitingPickup} paid orders awaiting pickup`,
    `${s.eligible} eligible for the raffle`,
    `${s.openIncidents.length} open incident${s.openIncidents.length === 1 ? "" : "s"}`,
    ...s.openIncidents.map((c) =>
      ["  " + (c.priority ?? "Normal"), c.title, c.station ?? "Venue", c.ownerLabel, c.status, c.note].filter(Boolean).join(" · "),
    ),
    "",
    "Stations",
    ...s.stations.map((t) => ["  " + t.label, t.status, t.lead ?? "No lead assigned"].join(" · ")),
    "",
    "Remaining checks",
    ...(s.checks.some((c) => !c.done) ? s.checks.filter((c) => !c.done).map((c) => `  ${c.team} · ${c.text}`) : ["  None. All checks complete."]),
    "",
    "Shift notes",
    ...(s.handovers.length
      ? s.handovers.map((n) => `  ${formatPht(n.createdAt)} PHT · ${n.createdBy} → ${n.ownerLabel ?? "—"} · ${n.note ?? ""}`)
      : ["  None yet."]),
  ];
  return lines.join("\n");
};

/** "SPCT-shift-2027-05-16.txt", by the Manila day it was generated. */
export const shiftSummaryFile = (s: IOperationsSummary) => `SPCT-shift-${manilaDay(new Date(s.generatedAt))}.txt`;

/** v29's contingency guide. Offline recovery (backup rosters, arrival import) is deferred, so it isn't referred to. */
export const CONTINGENCY_GUIDE = [
  {
    title: "Network or scanner outage",
    body: "Use the printed roster. Record pass ID, station, time and staff name. Keep new walk-ins on numbered sheets. Check them in once the connection returns, one arrival per person.",
  },
  {
    title: "Payment or pickup interruption",
    body: "Pause releases until payment and prior claims can be verified. Use numbered receipts for offline collections. Reconcile each receipt with the cashier before entering payments.",
  },
  {
    title: "Raffle or display interruption",
    body: "Pause the draw. Check draw history. Replay an existing result rather than drawing again. Follow the printed program until the display returns.",
  },
  {
    title: "Venue emergency",
    body: "Follow the venue emergency procedure and contact designated responders. Log an operational update once safe. Leave medical details out of the register.",
  },
];
