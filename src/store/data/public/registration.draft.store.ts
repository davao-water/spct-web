import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { PaymentMethodEnum } from "../../../enums/payment.method.enum";
import type { IRegistrationTypeResponse } from "../../../models/data/public/site.response";

export interface IDraftGuest {
  key: number;
  name: string;
  relationship?: string;
  meal: string;
  mobile?: string;
}

/** The registration form as it is filled in, step by step. */
export interface IRegistrationDraft {
  // 1 · About you
  firstName: string;
  middleName: string;
  lastName: string;
  suffix: string;
  email: string;
  countryCode: string;
  mobile: string;
  city: string;
  country: string;
  /** Set when they say the possible duplicate is a different person. */
  duplicateDismissedFor: string;
  /** The chosen photo's name; uploading it waits for the API. */
  photoFileName: string;
  // 2 · Your SPCT years
  batch?: number;
  department: string;
  program: string;
  studentNo: string;
  section: string;
  nickname: string;
  showOnBatch: boolean;
  // 3 · How are you coming?
  type: IRegistrationTypeResponse["id"];
  shirtSize: string;
  meal: string;
  accessibility: string;
  instructions: string;
  // 4 · Guests
  guests: IDraftGuest[];
  // 5 · Payment
  payLater: boolean;
  method: PaymentMethodEnum;
  reference: string;
  /** ISO date. */
  paidOn?: string;
  amount?: number;
  /** The chosen receipt's name. The file itself isn't kept across reloads. */
  receiptFileName: string;
  /** Where the receipt was uploaded; empty until it is. */
  receiptPath: string;
}

export const EMPTY_DRAFT: IRegistrationDraft = {
  firstName: "",
  middleName: "",
  lastName: "",
  suffix: "—",
  email: "",
  countryCode: "+63",
  mobile: "",
  city: "",
  country: "Philippines",
  duplicateDismissedFor: "",
  photoFileName: "",
  department: "High School",
  program: "",
  studentNo: "",
  section: "",
  nickname: "",
  showOnBatch: true,
  type: "guest",
  shirtSize: "L",
  meal: "Regular",
  accessibility: "",
  instructions: "",
  guests: [],
  payLater: false,
  method: PaymentMethodEnum.GCash,
  reference: "",
  receiptFileName: "",
  receiptPath: "",
};

type States = {
  draft: IRegistrationDraft;
  /** The furthest step finished (0 = none), so later steps can't be skipped to. */
  completed: number;
};

type Actions = {
  /** Saves a step's answers and marks it finished. */
  saveStep: (step: number, values: Partial<IRegistrationDraft>) => void;
  update: (values: Partial<IRegistrationDraft>) => void;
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
      saveStep: (step, values) =>
        set((state) => ({
          draft: { ...state.draft, ...values },
          completed: Math.max(state.completed, step),
        })),
      update: (values) => set((state) => ({ draft: { ...state.draft, ...values } })),
      reset: () => set(() => ({ draft: EMPTY_DRAFT, completed: 0 })),
    }),
    { name: "sa-registration-draft", storage: createJSONStorage(() => sessionStorage) },
  ),
);
