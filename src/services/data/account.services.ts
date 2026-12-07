import type { IRequest } from "../../models/common/request.model";
import requests from "../../utils/http.utils";

const baseRoute = "account";

const AccountServices = {
  getMe: (value: IRequest) => requests.get(`${baseRoute}/me`, value.config),

  // The same call, answering with the status instead of throwing on 4xx/5xx —
  // start-up needs to tell a refused token (401/403) from a server error.
  getMeWithStatus: (value: IRequest) =>
    requests.get(`${baseRoute}/me`, {
      ...value.config,
      validateStatus: () => true,
    }),
};

export default AccountServices;
