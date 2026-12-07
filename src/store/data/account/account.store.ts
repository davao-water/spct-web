import type { IAccountResponse } from "../../../models/data/account/account.response";
import { create } from "../../common/reset.store";

type States = {
  userDetails?: IAccountResponse;
  logout: boolean;
};

type Actions = {
  setUserDetails: (useDetails: IAccountResponse) => void;
  setLogout: (logout: boolean) => void;
};

const initialValues: States = {
  userDetails: undefined,
  logout: false,
};

export const useAccountStore = create<States & Actions>()((set) => ({
  ...initialValues,
  setUserDetails: (userDetails: IAccountResponse) =>
    set(() => ({ userDetails })),
  setLogout: (logout: boolean) => set(() => ({ logout })),
}));