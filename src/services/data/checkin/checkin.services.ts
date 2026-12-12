import { isSupabaseConfigured } from "../../../utils/supabase.utils";
import { mockCheckInApi } from "../../mock/mock.checkin";
import { supabaseCheckInApi } from "../../supabase/supabase.checkin";

/**
 * The Check-In Station's calls: the live monitor, attendance, finding and
 * checking someone in, undoing it, and opening the gates.
 */
const CheckInServices: typeof mockCheckInApi = isSupabaseConfigured ? supabaseCheckInApi : mockCheckInApi;

export default CheckInServices;
