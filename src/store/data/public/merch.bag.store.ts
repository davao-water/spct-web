import { createJSONStorage, persist } from "zustand/middleware";
import { MAX_QUANTITY, sameItem, type IMerchChoice } from "../../../utils/merch.utils";
import { create } from "../../common/reset.store";

export interface IBagLine extends IMerchChoice {
  /** Stable list key. */
  id: string;
}

type States = {
  lines: IBagLine[];
  /** The bag just before the last removal, for "Undo removal". */
  previous?: IBagLine[];
};

type Actions = {
  /** Adds a choice, or raises the quantity of the same item with the same sizes. */
  add: (choice: IMerchChoice) => void;
  /** 0 removes the line (and can be undone). */
  setQuantity: (id: string, quantity: number) => void;
  remove: (id: string) => void;
  clear: () => void;
  undo: () => void;
  /** The undo offer lapses (the bag was closed). */
  forget: () => void;
  /** Lines that were reserved: they leave the bag for good. */
  drop: (ids: string[]) => void;
};

/**
 * The shop's bag: a wish list until the person reserves it while registering or in My Registration.
 * Kept in sessionStorage like the registration draft, so a reload keeps it and a closed tab starts clean.
 */
export const useMerchBagStore = create<States & Actions>()(
  persist(
    (set) => ({
      lines: [],
      add: (choice) =>
        set((state) => {
          const found = state.lines.find((l) => sameItem(l, choice));
          if (found) {
            const quantity = Math.min(MAX_QUANTITY, found.quantity + choice.quantity);
            return { lines: state.lines.map((l) => (l.id === found.id ? { ...l, ...choice, quantity } : l)), previous: undefined };
          }
          return { lines: [...state.lines, { ...choice, id: crypto.randomUUID() }], previous: undefined };
        }),
      setQuantity: (id, quantity) =>
        set((state) =>
          quantity < 1
            ? { lines: state.lines.filter((l) => l.id !== id), previous: state.lines }
            : { lines: state.lines.map((l) => (l.id === id ? { ...l, quantity: Math.min(MAX_QUANTITY, quantity) } : l)), previous: undefined },
        ),
      remove: (id) => set((state) => ({ lines: state.lines.filter((l) => l.id !== id), previous: state.lines })),
      clear: () => set((state) => (state.lines.length ? { lines: [], previous: state.lines } : {})),
      undo: () => set((state) => (state.previous ? { lines: state.previous, previous: undefined } : {})),
      forget: () => set((state) => (state.previous ? { previous: undefined } : {})),
      drop: (ids) => set((state) => ({ lines: state.lines.filter((l) => !ids.includes(l.id)), previous: undefined })),
    }),
    {
      name: "sa-merch-bag",
      storage: createJSONStorage(() => sessionStorage),
      // An undo offer belongs to the open dialog, not to the next visit.
      partialize: (state) => ({ lines: state.lines }),
    },
  ),
);
