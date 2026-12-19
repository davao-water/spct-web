import { createJSONStorage, persist } from "zustand/middleware";
import type { IPersonName } from "../../../models/data/spct/spct.common.model";
import type { IRegistrationResponse } from "../../../models/data/spct/spct.public.response";
import type { IMerchChoice } from "../../../utils/merch.utils";
import { create } from "../../common/reset.store";

export interface IDraftClassmate extends IPersonName {
  /** Stable list key; never sent. */
  key: string;
}

/** A merchandise line for one person who will attend. */
export interface IDraftMerchLine extends IMerchChoice {
  key: string;
  /** "contact", or the classmate's key. */
  owner: string;
  /** The shop bag line it was copied from: it leaves the bag once reserved. */
  fromBag?: string;
}

/** What became of one person's order after the passes step tried to reserve it. */
export type IOrderOutcome =
  | { state: "placed"; number: string; total: number; payment: string }
  | { state: "failed"; message: string; /** No answer at all: the same write may be retried. */ unknown: boolean }
  | { state: "waiting" }
  | { state: "unmatched" };

/**
 * One person's merchandise, kept past submission: registration carries no merchandise, so the
 * passes step reserves it once the emailed code signs this browser in.
 */
export interface IPlannedOrder {
  owner: string;
  name: string;
  /** First, last and suffix, as the API names the attendee: how this person is found in its list. */
  apiName: string;
  /** No other classmate has the same name, so a match on the name is certain. */
  unique: boolean;
  organizer: boolean;
  lines: IDraftMerchLine[];
  /** One Idempotency-Key for this person's order, kept so a retry after a lost answer isn't a second order. */
  key: string;
  outcome?: IOrderOutcome;
}

/** The registration form as it is filled in, step by step. */
export interface IRegistrationDraft {
  // 1 · Your details
  first: string;
  middle: string;
  last: string;
  maiden: string;
  suffix?: string;
  batch?: number;
  city: string;
  email: string;
  phone: string;
  /** Unanswered until they pick; the contact may register classmates without coming. */
  attending?: boolean;
  // 2 · Classmates
  classmates: IDraftClassmate[];
  // 3 · Merchandise (optional)
  merch: IDraftMerchLine[];
  // 4 · Review
  authorized: boolean;
  updates: boolean;
}

export const EMPTY_DRAFT: IRegistrationDraft = {
  first: "",
  middle: "",
  last: "",
  maiden: "",
  city: "",
  email: "",
  phone: "",
  classmates: [],
  merch: [],
  authorized: false,
  updates: false,
};

/** A submitted registration: what the passes step needs, kept so a reload doesn't lose it. */
export interface IRegistrationDone extends IRegistrationResponse {
  email: string;
  batch: number;
  /** When the latest code was asked for (ms), for the one-a-minute resend gap. */
  sentAt: number;
}

type States = {
  draft: IRegistrationDraft;
  /** The furthest step finished (0 = none), so later steps can't be skipped to. */
  completed: number;
  /** What the server said was wrong, by its field path ("contact.email", "classmates.2.last"). */
  fieldErrors: Record<string, string>;
  /**
   * The submission's Idempotency-Key and the body it was sent with. A retry of the same body
   * (after a dropped connection) reuses the key, so the group is created once.
   */
  pendingWrite?: { key: string; body: string };
  done?: IRegistrationDone;
  /** Merchandise to reserve after the code is entered. */
  orders: IPlannedOrder[];
};

type Actions = {
  /** Saves a step's answers and marks it finished. */
  saveStep: (step: number, values: Partial<IRegistrationDraft>) => void;
  update: (values: Partial<IRegistrationDraft>) => void;
  setFieldErrors: (fieldErrors: Record<string, string>) => void;
  setPendingWrite: (pendingWrite?: { key: string; body: string }) => void;
  /**
   * The registration went through: clear the form, keep the acknowledgement. Progress stays
   * until the passes step calls `closeSteps`, so the review step isn't bounced back to step 1
   * in the moment before the navigation lands.
   */
  finish: (done: IRegistrationDone, orders?: IPlannedOrder[]) => void;
  /** The passes are showing: the form steps start over from step 1. */
  closeSteps: () => void;
  /** A fresh code was requested for the same registration. */
  setChallenge: (challengeId: string, sentAt: number) => void;
  setOutcome: (owner: string, outcome: IOrderOutcome | undefined) => void;
  reset: () => void;
};

/**
 * The registration in progress. Kept in sessionStorage, so a reload or a
 * trip back to an earlier step loses nothing, and a closed tab starts clean.
 */
export const useRegistrationDraftStore = create<States & Actions>()(
  persist(
    (set) => ({
      draft: EMPTY_DRAFT,
      completed: 0,
      fieldErrors: {},
      orders: [],
      saveStep: (step, values) =>
        set((state) => ({
          draft: { ...state.draft, ...values },
          completed: Math.max(state.completed, step),
        })),
      update: (values) => set((state) => ({ draft: { ...state.draft, ...values } })),
      setFieldErrors: (fieldErrors) => set(() => ({ fieldErrors })),
      setPendingWrite: (pendingWrite) => set(() => ({ pendingWrite })),
      finish: (done, orders = []) => set(() => ({ draft: EMPTY_DRAFT, fieldErrors: {}, pendingWrite: undefined, done, orders })),
      closeSteps: () => set((state) => (state.completed ? { completed: 0 } : {})),
      setChallenge: (challengeId, sentAt) => set((state) => (state.done ? { done: { ...state.done, challengeId, sentAt } } : {})),
      setOutcome: (owner, outcome) =>
        set((state) => ({ orders: state.orders.map((o) => (o.owner === owner ? { ...o, outcome } : o)) })),
      reset: () => set(() => ({ draft: EMPTY_DRAFT, completed: 0, fieldErrors: {}, pendingWrite: undefined, done: undefined, orders: [] })),
    }),
    {
      name: "sa-registration-v2",
      storage: createJSONStorage(() => sessionStorage),
      // A draft saved before a field existed (merchandise came later) still gets that field's empty value.
      merge: (saved, current) => {
        const stored = (saved ?? {}) as Partial<States>;
        return { ...current, ...stored, draft: { ...EMPTY_DRAFT, ...stored.draft } };
      },
    },
  ),
);
