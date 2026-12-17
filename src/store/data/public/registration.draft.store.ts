import { createJSONStorage, persist } from "zustand/middleware";
import type { IPersonName } from "../../../models/data/spct/spct.common.model";
import type { IRegistrationResponse } from "../../../models/data/spct/spct.public.response";
import { create } from "../../common/reset.store";

export interface IDraftClassmate extends IPersonName {
  /** Stable list key; never sent. */
  key: string;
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
  // 3 · Review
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
  authorized: false,
  updates: false,
};

/** A submitted registration: what the passes step needs, kept so a reload doesn't lose it. */
export interface IRegistrationDone extends IRegistrationResponse {
  email: string;
  batch: number;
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
};

type Actions = {
  /** Saves a step's answers and marks it finished. */
  saveStep: (step: number, values: Partial<IRegistrationDraft>) => void;
  update: (values: Partial<IRegistrationDraft>) => void;
  setFieldErrors: (fieldErrors: Record<string, string>) => void;
  setPendingWrite: (pendingWrite?: { key: string; body: string }) => void;
  /** The registration went through: clear the form, keep the acknowledgement. */
  finish: (done: IRegistrationDone) => void;
  /** A fresh code was requested for the same registration. */
  setChallenge: (challengeId: string) => void;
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
      saveStep: (step, values) =>
        set((state) => ({
          draft: { ...state.draft, ...values },
          completed: Math.max(state.completed, step),
        })),
      update: (values) => set((state) => ({ draft: { ...state.draft, ...values } })),
      setFieldErrors: (fieldErrors) => set(() => ({ fieldErrors })),
      setPendingWrite: (pendingWrite) => set(() => ({ pendingWrite })),
      finish: (done) => set(() => ({ draft: EMPTY_DRAFT, completed: 0, fieldErrors: {}, pendingWrite: undefined, done })),
      setChallenge: (challengeId) => set((state) => (state.done ? { done: { ...state.done, challengeId } } : {})),
      reset: () => set(() => ({ draft: EMPTY_DRAFT, completed: 0, fieldErrors: {}, pendingWrite: undefined, done: undefined })),
    }),
    { name: "sa-registration-v2", storage: createJSONStorage(() => sessionStorage) },
  ),
);
