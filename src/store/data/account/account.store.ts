import type { IAccountResponse } from "../../../models/data/account/account.response";
import { create } from "../../common/reset.store";

type States = {
  userDetails?: IAccountResponse;
  logout: boolean;
  /** Why a staff email sign-in was turned away (e.g. not on the event team). */
  signInError?: string;
};

type Actions = {
  setUserDetails: (useDetails: IAccountResponse) => void;
  setLogout: (logout: boolean) => void;
  setSignInError: (signInError?: string) => void;
};

const initialValues: States = {
  userDetails: undefined,
  logout: false,
  signInError: undefined,
};

export const useAccountStore = create<States & Actions>()((set) => ({
  ...initialValues,
  setUserDetails: (userDetails: IAccountResponse) =>
    set(() => ({ userDetails })),
  setLogout: (logout: boolean) => set(() => ({ logout })),
  setSignInError: (signInError?: string) => set(() => ({ signInError })),
}));
