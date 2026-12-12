export interface IBatchCountResponse {
  batch: number;
  registered: number;
  /** Registrants whose payment is verified (or waived). */
  confirmed: number;
}

/** Registrations per batch, most first. Counts only: names are never sent. */
export interface IBatchRankingResponse {
  registered: number;
  batches: IBatchCountResponse[];
}
