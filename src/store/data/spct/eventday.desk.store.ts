import { create } from "../../common/reset.store";

type States = {
  /** The incident dialog: a new incident, or one being updated (by id). */
  incident?: "new" | string;
  /** The station whose status is being updated. */
  stationId?: string;
};

type Actions = {
  openIncident: (incident: "new" | string | undefined) => void;
  openStation: (stationId: string | undefined) => void;
};

/** The event-day desk's dialogs, shared by every tab so the header and any row can open them. */
export const useEventDayDeskStore = create<States & Actions>()((set) => ({
  incident: undefined,
  stationId: undefined,
  openIncident: (incident) => set({ incident }),
  openStation: (stationId) => set({ stationId }),
}));
