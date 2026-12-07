import type {
  IBatchListRequest,
  IRegistrantListRequest,
} from "../../../models/data/registrant/registrant.request";
import type {
  IBatchResponse,
  IRegistrantListResponse,
} from "../../../models/data/registrant/registrant.response";
import { mockApi } from "../../mock/mock.db";

/**
 * Registrants. Mocked until the API exists; the real calls will be
 * `requests.get("events/{eventId}/registrants", { params })` and
 * `requests.get("events/{eventId}/registrants/batches")`, each returning
 * `res.data`.
 */
const RegistrantServices = {
  getAll: (request: IRegistrantListRequest): Promise<IRegistrantListResponse> =>
    mockApi.registrants.getAll(request),

  getBatches: (request: IBatchListRequest): Promise<IBatchResponse[]> =>
    mockApi.registrants.getBatches(request),
};

export default RegistrantServices;
