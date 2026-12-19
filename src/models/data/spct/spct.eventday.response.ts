import type { RegistrationSource } from "./spct.common.model";

// Milestone C: raffle, live monitor and venue display, event day. Times are ISO 8601 (UTC); show them in Asia/Manila.

export type PrizeCategory = "Door prize" | "Major prize" | "Grand prize";
export type PrizeStatus = "available" | "paused" | "exhausted";

export interface IPrize {
  id: string;
  name: string;
  sponsor: string | null;
  category: PrizeCategory | null;
  qty: number;
  /** Current (not redrawn) awards. */
  awarded: number;
  remaining: number;
  hidden: boolean;
  status: PrizeStatus;
  version: number;
}

/** The rules a draw ran under, frozen with it. */
export interface IDrawRules {
  requireCheckin: boolean;
  repeatWinners: boolean;
  batch: number | null;
  source: RegistrationSource | null;
}

export type AwardStatus = "unclaimed" | "claimed" | "redrawn";

export interface IAward {
  id: string;
  drawId: string;
  /** 1 for RF-001. */
  round: number;
  attendeeId: string;
  name: string;
  batch: number;
  prize: { id: string; name: string; sponsor: string | null };
  drawnAt: string;
  status: AwardStatus;
  claimedAt: string | null;
  claimedBy: string | null;
  redrawnAt: string | null;
  redrawnBy: string | null;
  /** Why it was redrawn. */
  reason: string | null;
  /** The award this one replaced. */
  replaces: string | null;
  /** The award that replaced this one. */
  replacedBy: string | null;
  /** 1 while open; send it as If-Match to claim or redraw. */
  version: number;
}

export interface IDraw {
  id: string;
  round: number;
  /** "RF-001". */
  code: string;
  prize: { id: string; name: string; sponsor: string | null; category: PrizeCategory | null };
  rules: IDrawRules;
  count: number;
  /** Size of the stored eligible pool. */
  eligible: number;
  /** A redraw: the award it replaced and the reason. */
  replaces: string | null;
  reason: string | null;
  drawnAt: string;
  drawnBy: string;
  winners: IAward[];
}

export interface IRaffleSummary {
  /** The event is live and the raffle switch is on. */
  drawOpen: boolean;
  /** The rules a draw would use now, with the filters asked for. */
  rules: IDrawRules;
  eligible: number;
  prizesLeft: number;
  /** Current awards. */
  winners: number;
  unclaimed: number;
  /** Unresolved possible duplicates: both people stay out of draws until resolved. */
  pendingDuplicates: number;
  maxWinners: number;
  latest: IDraw | null;
}

// ── Monitor and display ──

export type DisplayScene = "attendance" | "batches" | "program" | "announcement" | "raffle" | "sponsors";

export interface IDisplayState {
  scene: DisplayScene;
  hold: boolean;
  cycle: boolean;
  seconds: number;
  /** Rotation counts slides from here: slide = scene + floor((now − changedAt) / seconds) while cycling. */
  changedAt: string;
  program: string;
  upNext: string;
  notice: string;
  shareNames: boolean;
  /** A stored draw shown on the raffle slide; the latest when null. */
  drawId: string | null;
}

export interface ILiveStats {
  registered: number;
  present: number;
  percent: number;
  batchesPresent: number;
  topBatches: Array<{ year: number; n: number }>;
}

export interface IRaffleSlide {
  code: string;
  prize: string;
  sponsor: string | null;
  /** `name` is null unless the operator shows names. Redrawn results are left out. */
  winners: Array<{ name: string | null; batch: number }>;
}

export type PairingStatus = "waiting" | "active" | "expired" | "revoked";

export interface IPairing {
  id: string;
  label: string;
  status: PairingStatus;
  createdAt: string;
  createdBy: string;
  codeExpiresAt: string;
  grantHours: number;
  pairedAt: string | null;
  expiresAt: string | null;
  lastSeenAt: string | null;
  /** Active, but hasn't refreshed for `staleAfterSeconds`. */
  stale: boolean;
}

export interface IMonitorSnapshot {
  wallOpen: boolean;
  state: IDisplayState;
  stats: ILiveStats;
  /** `name` is null for staff who can't see attendance. */
  arrivals: Array<{ name: string | null; batch: number; arrivedAt: string }>;
  raffle: IRaffleSlide | null;
  sponsors: string[];
  pairings: IPairing[];
  scenes: DisplayScene[];
  staleAfterSeconds: number;
  serverTime: string;
}

/** Shown once: the screen types it in at /spct/alumni/display. */
export interface IPairingCode {
  id: string;
  label: string;
  /** "ABCD-1234". */
  code: string;
  codeExpiresAt: string;
  grantHours: number;
}

interface IDisplayBase {
  title: string;
  slogan: string | null;
  zone: string;
  serverTime: string;
  expiresAt: string;
  refreshSeconds: number;
}

/** The venue screen's whole view of the event. Closed and held states carry nothing else. */
export type IDisplayFeed =
  | (IDisplayBase & { open: false })
  | (IDisplayBase & { open: true; hold: true })
  | (IDisplayBase & {
      open: true;
      hold: false;
      scene: DisplayScene;
      cycle: boolean;
      seconds: number;
      changedAt: string;
      program: string;
      upNext: string;
      notice: string;
      scenes: DisplayScene[];
      stats: ILiveStats;
      raffle: IRaffleSlide | null;
      sponsors: string[];
    });

// ── Event day ──

export type StationStatus = "Unverified" | "Ready" | "Needs support" | "Closed";
export type IncidentPriority = "Normal" | "High" | "Urgent";
export type IncidentStatus = "Open" | "In progress" | "Resolved";
export type OperationKind = "check" | "incident" | "handover" | "station_update";

export interface IStationState {
  id: string;
  label: string;
  status: StationStatus;
  lead: string | null;
  updatedAt: string | null;
  /** Send as If-Match with a station update. */
  version: number;
}

export interface IOperation {
  id: string;
  kind: OperationKind;
  stationId: string | null;
  station: string | null;
  /** Incident description; a check's key; "Shift handover"; a station's label. */
  title: string;
  /** Incident owner, incoming lead, station lead, or a check's team. */
  ownerLabel: string | null;
  priority: IncidentPriority | null;
  status: string;
  note: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
  version: number;
}

export interface IOperationHistoryEntry {
  action: string;
  at: string;
  by: string | null;
  note?: string | null;
  status?: string;
  priority?: string;
  ownerLabel?: string;
  before?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface IOperationDetail extends IOperation {
  history: IOperationHistoryEntry[];
}

export interface IOpeningCheck {
  key: string;
  team: string;
  text: string;
  /** The record, once first confirmed. */
  id: string | null;
  done: boolean;
  by: string | null;
  at: string | null;
  version: number | null;
}

export interface IOperationsSummary {
  event: { title: string; venue: string; startsAt: string; zone: string };
  generatedAt: string;
  generatedBy: string;
  stations: IStationState[];
  ready: number;
  checks: IOpeningCheck[];
  checksDone: number;
  openIncidents: IOperation[];
  handovers: IOperation[];
  present: number;
  active: number;
  awaitingPickup: number;
  eligible: number;
}
