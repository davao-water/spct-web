import { isSupabaseConfigured } from "../../../utils/supabase.utils";
import { mockSettingsApi } from "../../mock/mock.settings";
import { supabaseSettingsApi } from "../../supabase/supabase.settings";

/**
 * The System Settings screens' calls: Event, Registration, Team, Roles, Audit
 * log and Events. The two backends answer with the same shapes, so the whole
 * namespace switches at once.
 */
const SettingsServices: typeof mockSettingsApi = isSupabaseConfigured ? supabaseSettingsApi : mockSettingsApi;

export default SettingsServices;
