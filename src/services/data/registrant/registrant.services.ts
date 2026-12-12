import type {
  IBatchListRequest,
  IRegistrantListRequest,
} from "../../../models/data/registrant/registrant.request";
import type {
  IBatchResponse,
  IRegistrantListResponse,
} from "../../../models/data/registrant/registrant.response";
import { isSupabaseConfigured } from "../../../utils/supabase.utils";
import { mockApi } from "../../mock/mock.db";
import { supabaseAdminApi } from "../../supabase/supabase.admin";

/** Registrants: admin_list_registrants and admin_batch_counts, or the mock without Supabase. */
const RegistrantServices = {
  getAll: (request: IRegistrantListRequest): Promise<IRegistrantListResponse> =>
    isSupabaseConfigured ? supabaseAdminApi.registrants.getAll(request) : mockApi.registrants.getAll(request),

  getBatches: (request: IBatchListRequest): Promise<IBatchResponse[]> =>
    isSupabaseConfigured ? supabaseAdminApi.registrants.getBatches(request) : mockApi.registrants.getBatches(request),
};

export default RegistrantServices;
