import type { IDashboardSummaryRequest } from "../../../models/data/dashboard/dashboard.request";
import type { IDashboardSummaryResponse } from "../../../models/data/dashboard/dashboard.response";
import { mockApi } from "../../mock/mock.db";

/**
 * The dashboard's headline figures. Mocked until the API exists; the real call
 * will be `requests.get("events/{eventId}/dashboard").then((res) => res.data)`.
 */
const DashboardServices = {
  getSummary: (request: IDashboardSummaryRequest): Promise<IDashboardSummaryResponse> =>
    mockApi.dashboard.getSummary(request),
};

export default DashboardServices;
