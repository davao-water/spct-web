/** The dashboard's four headline cards. */
export interface IDashboardSummaryResponse {
  registrations: { total: number; capacity: number; thisWeek: number };
  payments: { confirmed: number; pending: number };
  revenue: {
    collected: number;
    today: number;
    awaitingAmount: number;
    awaitingProofs: number;
  };
  checkIn: {
    perMinute: number;
    /** Check-ins per minute over the last hour, oldest first. */
    lastHour: number[];
    total: number;
    byGate: { gate: string; count: number }[];
  };
  /** ISO time the figures were computed. */
  syncedAt: string;
}
