import { isSupabaseConfigured } from "../../../utils/supabase.utils";
import { mockRaffleApi } from "../../mock/mock.raffle";
import { supabaseRaffleApi } from "../../supabase/supabase.raffle";

/** Raffle Control's calls: the draw session, its rules and draws, and the prizes. */
const RaffleServices: typeof mockRaffleApi = isSupabaseConfigured ? supabaseRaffleApi : mockRaffleApi;

export default RaffleServices;
