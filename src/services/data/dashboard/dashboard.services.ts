import type { IDashboardSummaryRequest } from "../../../models/data/dashboard/dashboard.request";
import type { IDashboardSummaryResponse } from "../../../models/data/dashboard/dashboard.response";
import { isSupabaseConfigured } from "../../../utils/supabase.utils";
import { mockApi } from "../../mock/mock.db";
import { supabaseAdminApi } from "../../supabase/supabase.admin";

/** The dashboard's headline figures: admin_dashboard_summary, or the mock without Supabase. */
const DashboardServices = {
  getSummary: (request: IDashboardSummaryRequest): Promise<IDashboardSummaryResponse> =>
    isSupabaseConfigured ? supabaseAdminApi.dashboard.getSummary(request) : mockApi.dashboard.getSummary(request),
};

export default DashboardServices;
