import { isSupabaseConfigured } from "../../../utils/supabase.utils";
import { mockRegistrantsApi } from "../../mock/mock.registrants";
import { supabaseRegistrantsApi } from "../../supabase/supabase.registrants";

/**
 * The Registrants and Payments screens' calls: registrants (list, record,
 * add, edit, status, notes, batches), guests, and payment records (all
 * payments, office payments, waivers, refunds). The two backends answer with
 * the same shapes, so the whole namespace switches at once.
 */
const RegistrantAdminServices: typeof mockRegistrantsApi = isSupabaseConfigured
  ? supabaseRegistrantsApi
  : mockRegistrantsApi;

export default RegistrantAdminServices;
