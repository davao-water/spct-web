import { useMemo, useState } from "react";
import type { IBatchTotal } from "../../models/data/spct/spct.public.response";
import { homePath } from "../../routes/common/main.route";
import { formatCount } from "../../utils/format.utils";
import { useBatchTotals } from "../data/spct/spct.hook";
import { useShare } from "./share.hook";

/** Rows the leaderboard shows before "Show all". */
export const LEADERBOARD_ROWS = 8;

export interface IBatchRowView {
  rank: number;
  batch: number;
  registered: number;
  /** Checked in at the gate. */
  present: number;
  /** The bar's length: a share of the top batch. */
  width: string;
  /** 1–3 get a medal colour. */
  medal?: "gold" | "silver" | "bronze";
}

export interface IBatchesView {
  overline: string;
  /** Second, first, third: the podium's order. */
  podium: IBatchRowView[];
  rows: IBatchRowView[];
}

const MEDALS = ["gold", "silver", "bronze"] as const;

/**
 * The API lists every graduation year, empty ones too; the leaderboard ranks the years with
 * anyone registered, most first (the newer batch first on a tie).
 */
export const buildBatchesView = (totals: IBatchTotal[]): IBatchesView => {
  const ranked = totals
    .filter((b) => b.registered > 0)
    .sort((a, b) => b.registered - a.registered || b.batch - a.batch);
  const registered = ranked.reduce((sum, b) => sum + b.registered, 0);
  const top = ranked[0]?.registered || 1;
  const rows: IBatchRowView[] = ranked.map((b, i) => ({
    rank: i + 1,
    batch: b.batch,
    registered: b.registered,
    present: b.present,
    width: `${Math.round((b.registered / top) * 100)}%`,
    medal: i < MEDALS.length ? MEDALS[i] : undefined,
  }));
  const count = rows.length;
  return {
    overline: `${formatCount(registered)} ${registered === 1 ? "alumnus" : "alumni"} · ${count} ${count === 1 ? "batch" : "batches"}`,
    podium: [rows[1], rows[0], rows[2]].filter((row): row is IBatchRowView => !!row),
    rows,
  };
};

/** The digits typed, matched anywhere in the year: "02" finds 2002 and 2020. */
export const filterBatches = (rows: IBatchRowView[], query: string) => {
  const digits = query.replace(/\D/g, "");
  return digits ? rows.filter((row) => String(row.batch).includes(digits)) : rows;
};

/** The Batches page: the podium, a search by year, the leaderboard and the invite. */
export const useBatchesPage = () => {
  const { data, isLoading } = useBatchTotals();
  const view = useMemo(() => (data ? buildBatchesView(data) : undefined), [data]);
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const { share } = useShare();

  const searching = query.replace(/\D/g, "") !== "";
  const matches = view ? filterBatches(view.rows, query) : [];
  const rows = searching || showAll ? matches : matches.slice(0, LEADERBOARD_ROWS);

  const invite = () =>
    share({
      title: "SPCT Grand Alumni Homecoming",
      text: "Come home with the batch. Register for the SPCT Grand Alumni Homecoming:",
      url: `${window.location.origin}${homePath}`,
      copied: "Invite link copied",
    });

  return {
    view,
    isLoading,
    query,
    setQuery,
    clearQuery: () => setQuery(""),
    rows,
    canShowAll: !!view && !searching && !showAll && view.rows.length > LEADERBOARD_ROWS,
    showAll: () => setShowAll(true),
    invite,
  };
};
