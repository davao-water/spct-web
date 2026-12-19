import { create } from "../../common/reset.store";

/** The person an order is being taken for. */
export interface IMerchBuyer {
  id: string;
  name: string;
  batch: number;
}

type States = {
  /** The order open in the drawer, from any tab or the pass strip. */
  orderId?: string;
  /** A dialog to open on that order as soon as it has loaded (the Releasing tab's row buttons). */
  intent?: "ready" | "release";
  /** The New order dialog: open, and for whom if already chosen. */
  newOrder: { open: boolean; buyer?: IMerchBuyer };
};

type Actions = {
  openOrder: (orderId: string, intent?: "ready" | "release") => void;
  clearIntent: () => void;
  closeOrder: () => void;
  startOrder: (buyer?: IMerchBuyer) => void;
  closeNewOrder: () => void;
};

/** The merchandise desk's dialogs, shared by every tab so a scan or a row can open them. */
export const useMerchDeskStore = create<States & Actions>()((set) => ({
  orderId: undefined,
  intent: undefined,
  newOrder: { open: false },
  openOrder: (orderId, intent) => set({ orderId, intent }),
  clearIntent: () => set({ intent: undefined }),
  closeOrder: () => set({ orderId: undefined, intent: undefined }),
  startOrder: (buyer) => set({ newOrder: { open: true, buyer }, orderId: undefined }),
  closeNewOrder: () => set({ newOrder: { open: false } }),
}));
