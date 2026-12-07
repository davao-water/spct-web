import { create } from "zustand";

/** How long a toast stays up, as in the design. */
const TOAST_MS = 2000;

type States = { text: string | null; key: number };
type Actions = { show: (text: string) => void };

let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * The public site's toast: one dark pill at the bottom, replaced by the next.
 * PublicLayout draws it; anything on the site calls `show`.
 */
export const useToastStore = create<States & Actions>()((set) => ({
  text: null,
  key: 0,
  show: (text) => {
    clearTimeout(timer);
    set((state) => ({ text, key: state.key + 1 }));
    timer = setTimeout(() => set(() => ({ text: null })), TOAST_MS);
  },
}));

export const useToast = () => useToastStore((state) => state.show);
