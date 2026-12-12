import { isSupabaseConfigured } from "../../../utils/supabase.utils";
import { mockReportsApi } from "../../mock/mock.reports";
import { supabaseReportsApi } from "../../supabase/supabase.reports";

/** Reports and exports; both backends answer with the same shapes. */
const ReportServices: typeof mockReportsApi = isSupabaseConfigured ? supabaseReportsApi : mockReportsApi;

export default ReportServices;
