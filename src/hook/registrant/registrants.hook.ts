import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import type {
  IPaymentStatus,
  IRegistrationStatus,
} from "../../models/data/registrant/registrant.response";
import { exportsPath, registrantDetailPath } from "../../routes/common/main.route";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatCount } from "../../utils/format.utils";
import { PAYMENT_STATUS, REGISTRATION_STATUS } from "../../utils/registrant.status.utils";
import { useRegistrantRows, useRegistrationTypes } from "../data/registrant/registrant.admin.hook";
import { useBatches } from "../data/registrant/registrant.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { useRegistrantFormHook } from "./registrant.form.hook";

/** How long typing pauses before the table is searched. */
const SEARCH_DELAY_MS = 350;
const PAGE_SIZE = 10;

const options = <T extends string>(map: Record<T, { label: string }>) =>
  (Object.keys(map) as T[]).map((value) => ({ value, label: map[value].label }));

/**
 * All registrants: search, the four filters, possible duplicates, paging,
 * and the Add registrant form. `?add=1` opens the form (the dashboard's
 * Add registrant button) and `?batch=2002` starts on one batch (Batches).
 */
export const useRegistrantsHook = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { eventId } = useCurrentEventHook();
  const form = useRegistrantFormHook({ onSaved: (saved) => navigate(registrantDetailPath(saved.id)) });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [registration, setRegistrationState] = useState<IRegistrationStatus>();
  const [payment, setPaymentState] = useState<IPaymentStatus>();
  const [batch, setBatchState] = useState<number | undefined>(() => Number(params.get("batch")) || undefined);
  const [typeId, setTypeIdState] = useState<string>();
  const [duplicatesOnly, setDuplicatesOnlyState] = useState(false);
  const [page, setPage] = useState(1);

  // A link asked for the add form: open it once, then drop the flag so a
  // reload doesn't open it again.
  const wantsAdd = params.get("add") === "1";
  useEffect(() => {
    if (!wantsAdd) return;
    form.openNew();
    setParams((current) => {
      current.delete("add");
      return current;
    }, { replace: true });
  }, [wantsAdd, form, setParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const list = useRegistrantRows(
    eventId == null
      ? null
      : {
          eventId,
          search: search || undefined,
          registration,
          payment,
          batch,
          typeId,
          duplicatesOnly: duplicatesOnly || undefined,
          page,
          pageSize: PAGE_SIZE,
        },
  );
  const batches = useBatches(eventId);
  const types = useRegistrationTypes(eventId);

  // Each filter change starts again from the first page.
  const filter = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };

  const data = list.data;
  const dups = data?.duplicates;
  const duplicateTotal = dups ? dups.email + dups.mobile + dups.nameBatch : 0;
  const isFiltered = Boolean(search || registration || payment || batch || typeId || duplicatesOnly);

  return {
    subtitle: data
      ? `${formatCount(data.counts.all)} registrations · ${formatCount(data.counts.confirmed)} confirmed · ${formatCount(data.counts.pending)} pending`
      : undefined,
    duplicates: duplicateTotal
      ? {
          total: duplicateTotal,
          parts: [
            ["Same email", dups!.email],
            ["Same mobile", dups!.mobile],
            ["Name and batch", dups!.nameBatch],
          ].filter(([, n]) => Number(n) > 0) as [string, number][],
        }
      : undefined,
    duplicatesOnly,
    toggleDuplicates: () => filter(setDuplicatesOnlyState)(!duplicatesOnly),

    searchInput,
    setSearchInput,
    registration,
    setRegistration: filter(setRegistrationState),
    registrationOptions: options(REGISTRATION_STATUS),
    payment,
    setPayment: filter(setPaymentState),
    paymentOptions: options(PAYMENT_STATUS),
    batch,
    setBatch: filter(setBatchState),
    batchOptions: (batches.data ?? []).map((b) => ({ value: b.batch, label: `Batch ${b.batch}` })),
    typeId,
    setTypeId: filter(setTypeIdState),
    typeOptions: (types.data ?? []).map((t) => ({ value: t.id, label: t.name })),
    isFiltered,
    clearFilters: () => {
      setSearchInput("");
      setSearch("");
      setRegistrationState(undefined);
      setPaymentState(undefined);
      setBatchState(undefined);
      setTypeIdState(undefined);
      setDuplicatesOnlyState(false);
      setPage(1);
    },

    rows: data?.items ?? [],
    total: data?.total ?? 0,
    page,
    pageSize: PAGE_SIZE,
    setPage,
    isLoading: list.isLoading,
    isFetching: list.isFetching,
    error: list.isError ? getApiErrorMessage(list.error, "Couldn’t load registrants.") : undefined,
    refetch: list.refetch,

    open: (id: string) => navigate(registrantDetailPath(id)),
    goToExports: () => navigate(exportsPath),
    form,
  };
};
