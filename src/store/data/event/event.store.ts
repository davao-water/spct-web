import { create } from "../../common/reset.store";

type States = {
  /** The event every admin screen is scoped to; null until events load. */
  selectedEventId: string | null;
};

type Actions = {
  setSelectedEventId: (selectedEventId: string) => void;
};

const initialValues: States = { selectedEventId: null };

export const useEventStore = create<States & Actions>()((set) => ({
  ...initialValues,
  setSelectedEventId: (selectedEventId: string) => set(() => ({ selectedEventId })),
}));
