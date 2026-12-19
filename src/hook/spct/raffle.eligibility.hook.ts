import { useState } from "react";
import { message } from "antd";
import type { RegistrationSource } from "../../models/data/spct/spct.common.model";
import type { IDrawFilter } from "../../models/data/spct/spct.eventday.request";
import { useRaffleDeskStore } from "../../store/data/spct/raffle.desk.store";
import { useEventHome } from "../data/spct/spct.hook";
import { useRaffleSummary } from "../data/spct/spct.eventday.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { SOURCE_LABEL, batchOptions } from "../../utils/spct.format.utils";
import { ruleText, whoCanWin } from "../../utils/spct.raffle.utils";

const same = (a: IDrawFilter, b: IDrawFilter) => (a.batch ?? null) === (b.batch ?? null) && (a.source ?? null) === (b.source ?? null);

/**
 * Raffle · Eligibility: who can win under the event's rules, and the optional batch and source
 * filters. The count updates for the filters as chosen; Apply makes them the desk's filters for
 * every later draw and redraw. Existing awards never change.
 */
export const useRaffleEligibilityHook = () => {
  const { can } = useStaffAccess();
  const applied = useRaffleDeskStore((s) => s.filter);
  const applyFilter = useRaffleDeskStore((s) => s.applyFilter);
  const [draft, setDraft] = useState<IDrawFilter>(applied);
  const preview = useRaffleSummary(draft, can("raffle"));
  const event = useEventHome();
  const range = event.data?.batches;
  const fields = spctFieldErrors(preview.error);

  return {
    isLoading: preview.isPending,
    isFetching: preview.isFetching,
    error: preview.error && !Object.keys(fields).length ? spctErrorMessage(preview.error, "The eligible count didn't load.") : undefined,
    fieldErrors: fields,
    retry: () => void preview.refetch(),
    who: preview.data ? whoCanWin(preview.data.rules) : "",
    rule: preview.data ? ruleText(preview.data.rules) : "",
    eligible: preview.data?.eligible,
    pendingDuplicates: preview.data?.pendingDuplicates ?? 0,
    batch: draft.batch,
    setBatch: (batch: number | undefined) => setDraft((d) => ({ ...d, batch })),
    batchOptions: range ? batchOptions.filter((b) => b.value >= range.min && b.value <= range.max) : batchOptions,
    source: draft.source,
    setSource: (source: RegistrationSource | undefined) => setDraft((d) => ({ ...d, source })),
    sourceOptions: (Object.keys(SOURCE_LABEL) as RegistrationSource[]).map((value) => ({ value, label: SOURCE_LABEL[value] })),
    changed: !same(draft, applied),
    isFiltered: !!(applied.batch || applied.source),
    apply: () => {
      const next: IDrawFilter = { ...(draft.batch ? { batch: draft.batch } : {}), ...(draft.source ? { source: draft.source } : {}) };
      applyFilter(next);
      void message.success(`Eligibility applied: ${preview.data ? ruleText(preview.data.rules) : "filters set"}.`);
    },
    reset: () => {
      setDraft({});
      applyFilter({});
      void message.success("Filters reset: all batches and all sources.");
    },
  };
};
