import type { IAccountResponse } from "../../../models/data/account/account.response";
import { isSupabaseConfigured } from "../../../utils/supabase.utils";
import { supabaseAdminApi } from "../../supabase/supabase.admin";

const notConfigured = () =>
  Promise.reject(new Error("Supabase isn't configured; staff sign in through the portal."));

/**
 * Staff sign-in with Supabase email login, used when Supabase is configured.
 * Otherwise the DCWD portal token and account/me sign staff in.
 */
const StaffAuthServices = {
  /** Whether staff sign in by email link rather than through the portal. */
  usesEmailSignIn: isSupabaseConfigured,

  /** The signed-in staff member; null when nobody is signed in. */
  getAccount: (): Promise<IAccountResponse | null> =>
    isSupabaseConfigured ? supabaseAdminApi.staff.getAccount() : notConfigured(),

  sendSignInLink: (email: string): Promise<void> =>
    isSupabaseConfigured ? supabaseAdminApi.staff.sendSignInLink(email) : notConfigured(),

  signOut: (): Promise<void> =>
    isSupabaseConfigured ? supabaseAdminApi.staff.signOut() : Promise.resolve(),
};

export default StaffAuthServices;
