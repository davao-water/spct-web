import { useState } from "react";
import { useBatchTotals } from "../data/spct/spct.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { formatPercent } from "../../utils/format.utils";

/** Batches: registered and present per graduation year. Counts only, never names. */
export const useBatchTotalsHook = () => {
  const totals = useBatchTotals();
  const [onlyRegistered, setOnlyRegistered] = useState(true);
  const all = [...(totals.data ?? [])].sort((a, b) => b.batch - a.batch);
  const rows = onlyRegistered ? all.filter((r) => r.registered > 0) : all;
  const registered = rows.reduce((sum, r) => sum + r.registered, 0);
  const present = rows.reduce((sum, r) => sum + r.present, 0);

  return {
    rows,
    isLoading: totals.isPending,
    error: totals.error ? spctErrorMessage(totals.error, "The batch totals didn't load.") : undefined,
    refetch: () => void totals.refetch(),
    onlyRegistered,
    setOnlyRegistered,
    registered,
    present,
    share: (r: { registered: number; present: number }) => formatPercent(r.present, r.registered, 0),
  };
};
