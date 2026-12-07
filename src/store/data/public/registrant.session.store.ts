import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type States = {
  /** Opens My Registration; set by the emailed link or by registering. */
  token: string | null;
};

type Actions = {
  setToken: (token: string | null) => void;
};

/**
 * The registrant's session on the public site — separate from the staff
 * portal session (auth.storage.utils), and kept when staff log out, so it uses
 * zustand's own `create` rather than the resettable one.
 */
export const useRegistrantSessionStore = create<States & Actions>()(
  persist(
    (set) => ({
      token: null,
      setToken: (token) => set(() => ({ token })),
    }),
    { name: "sa-registrant", storage: createJSONStorage(() => localStorage) },
  ),
);
