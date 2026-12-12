import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import type { IGuestRelationship, IMeal } from "../../models/data/registrant/registrant.response";
import { exportsPath, registrantDetailPath } from "../../routes/common/main.route";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatCount, formatPeso } from "../../utils/format.utils";
import { useGuestRows } from "../data/registrant/registrant.admin.hook";
import { useBatches } from "../data/registrant/registrant.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { useGuestFormHook } from "./guest.form.hook";
import { plural } from "./registrant.common.hook";

const SEARCH_DELAY_MS = 350;
const PAGE_SIZE = 10;

/** Registrants · Guests: every guest with who brought them, the guest figures, and editing a guest. */
export const useGuestsHook = () => {
  const navigate = useNavigate();
  const { eventId } = useCurrentEventHook();
  const guestForm = useGuestFormHook();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [relationship, setRelationshipState] = useState<IGuestRelationship>();
  const [meal, setMealState] = useState<IMeal>();
  const [batch, setBatchState] = useState<number>();
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const list = useGuestRows(
    eventId == null
      ? null
      : { eventId, search: search || undefined, relationship, meal, batch, page, pageSize: PAGE_SIZE },
  );
  const batches = useBatches(eventId);

  const filter = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };

  const summary = list.data?.summary;
  return {
    subtitle: summary
      ? `${plural(summary.guests, "guest")} across ${plural(summary.registrations, "registration")}`
      : undefined,
    stats: summary
      ? [
          { label: "Guests", value: formatCount(summary.guests) },
          ...summary.byType.map((t) => ({
            label: `With ${t.typeName}`,
            value: formatCount(t.guests),
            note: `up to ${t.maxGuests} · ${formatPeso(t.guestFee)} each`,
          })),
          { label: "Meal: Vegetarian / No pork", value: `${formatCount(summary.vegetarian)} / ${formatCount(summary.noPork)}` },
        ]
      : [],
    searchInput,
    setSearchInput,
    relationship,
    setRelationship: filter(setRelationshipState),
    meal,
    setMeal: filter(setMealState),
    batch,
    setBatch: filter(setBatchState),
    batchOptions: (batches.data ?? []).map((b) => ({ value: b.batch, label: `Batch ${b.batch}` })),
    isFiltered: Boolean(search || relationship || meal || batch),
    clearFilters: () => {
      setSearchInput("");
      setSearch("");
      setRelationshipState(undefined);
      setMealState(undefined);
      setBatchState(undefined);
      setPage(1);
    },
    rows: list.data?.items ?? [],
    total: list.data?.total ?? 0,
    page,
    pageSize: PAGE_SIZE,
    setPage,
    isLoading: list.isLoading,
    error: list.isError ? getApiErrorMessage(list.error, "Couldn’t load guests.") : undefined,
    refetch: list.refetch,
    openRegistrant: (id: string) => navigate(registrantDetailPath(id)),
    goToExports: () => navigate(exportsPath),
    guestForm,
  };
};
