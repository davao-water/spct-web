import { create } from "../../common/reset.store";

const KEY = "sa-station";

const read = () => {
  try {
    return window.localStorage.getItem(KEY) ?? undefined;
  } catch {
    return undefined;
  }
};

type States = {
  /** The check-in station this device works at; kept across reloads, since a device stays at one desk. */
  stationId?: string;
};

type Actions = {
  setStationId: (stationId: string) => void;
};

export const useStationStore = create<States & Actions>()((set) => ({
  stationId: read(),
  setStationId: (stationId: string) => {
    window.localStorage.setItem(KEY, stationId);
    set(() => ({ stationId }));
  },
}));
