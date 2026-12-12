import { isSupabaseConfigured } from "../../../utils/supabase.utils";
import { mockCmsApi } from "../../mock/mock.cms";
import { supabaseCmsApi } from "../../supabase/supabase.cms";

/**
 * The CMS screens' calls: Homepage, Announcements, Program, Sponsors, FAQs,
 * Gallery and image uploads. The two backends answer with the same shapes,
 * so the whole namespace switches at once.
 */
const CmsServices: typeof mockCmsApi = isSupabaseConfigured ? supabaseCmsApi : mockCmsApi;

export default CmsServices;
