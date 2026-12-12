import type { IEventResponse } from "../../../models/data/event/event.response";
import { isSupabaseConfigured } from "../../../utils/supabase.utils";
import { mockApi } from "../../mock/mock.db";
import { supabaseAdminApi } from "../../supabase/supabase.admin";

/** Homecoming events: admin_list_events, or the mock without Supabase. */
const EventServices = {
  getAll: (): Promise<IEventResponse[]> =>
    isSupabaseConfigured ? supabaseAdminApi.events.getAll() : mockApi.events.getAll(),
};

export default EventServices;
