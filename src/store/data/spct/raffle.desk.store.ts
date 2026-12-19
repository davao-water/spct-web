import type { IDrawFilter } from "../../../models/data/spct/spct.eventday.request";
import type { IAward, IDraw, IPrize } from "../../../models/data/spct/spct.eventday.response";
import { create } from "../../common/reset.store";

export type IAwardDialog = "details" | "claim" | "redraw";

/** What the full-screen presentation shows: a result just drawn (revealed) or a stored round (replayed). */
export type IPresentation = { mode: "result"; draw: IDraw } | { mode: "replay"; drawId: string };

type States = {
  /** Eligibility filters applied on the Eligibility tab; every draw and redraw sends them. */
  filter: IDrawFilter;
  /** The prize chosen for the next draw. */
  prizeId?: string;
  count: number;
  /** The Add / Edit prize dialog. */
  prizeEditor?: IPrize | "new";
  /** An award's dialog, from any tab. */
  award?: { award: IAward; dialog: IAwardDialog };
  /** A round's details (Draw history, or a link to it). */
  roundId?: string;
  presentation?: IPresentation;
};

type Actions = {
  applyFilter: (filter: IDrawFilter) => void;
  choosePrize: (prizeId: string) => void;
  setCount: (count: number) => void;
  editPrize: (prize: IPrize | "new" | undefined) => void;
  openAward: (award: IAward, dialog?: IAwardDialog) => void;
  closeAward: () => void;
  openRound: (drawId: string | undefined) => void;
  present: (presentation: IPresentation | undefined) => void;
};

/** The raffle desk's choices and dialogs, shared by every raffle tab. */
export const useRaffleDeskStore = create<States & Actions>()((set) => ({
  filter: {},
  prizeId: undefined,
  count: 1,
  prizeEditor: undefined,
  award: undefined,
  roundId: undefined,
  presentation: undefined,
  applyFilter: (filter) => set({ filter }),
  choosePrize: (prizeId) => set({ prizeId, count: 1 }),
  setCount: (count) => set({ count }),
  editPrize: (prizeEditor) => set({ prizeEditor }),
  openAward: (award, dialog = "details") => set({ award: { award, dialog }, roundId: undefined }),
  closeAward: () => set({ award: undefined }),
  openRound: (roundId) => set({ roundId, award: undefined }),
  present: (presentation) => set({ presentation, award: undefined, roundId: undefined }),
}));
