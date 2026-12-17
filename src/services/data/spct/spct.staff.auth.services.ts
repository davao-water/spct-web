import { staffSignInPath } from "../../../routes/common/main.route";
import { isSupabaseConfigured, staffClient } from "../../../utils/supabase.utils";

/** What the second sign-in step needs: a code from an app already set up, or setting one up. */
export type IStaffMfaStep =
  | { kind: "verify"; factorId: string }
  | { kind: "enroll"; factorId: string; qrCode: string; secret: string };

const fail = (error: { message?: string } | null, fallback: string) => {
  if (error) throw { status: 0, code: "auth", message: error.message || fallback };
};

/**
 * Staff credentials through Supabase Auth: an emailed sign-in link, then an
 * authenticator code (TOTP). The resulting access token is exchanged once for
 * the gateway's staff session cookie (SpctStaffServices.login); roles come
 * from the event database, never from this login.
 */
export const SpctStaffAuthServices = {
  /** Off in the local rehearsal and wherever the Supabase keys are missing. */
  isConfigured: isSupabaseConfigured,

  /** Emails a link that comes back to the staff sign-in page. Only invited staff have accounts. */
  sendSignInLink: async (email: string) => {
    const { error } = await staffClient().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}${staffSignInPath}`, shouldCreateUser: false },
    });
    fail(error, "Couldn't send the link. Try again.");
  },

  /** The email of the Supabase login on this device (from an opened link), if any. */
  signedInEmail: async (): Promise<string | null> => {
    if (!isSupabaseConfigured) return null;
    const { data } = await staffClient().auth.getSession();
    return data.session ? (data.session.user.email ?? "") : null;
  },

  /** Whether the login has passed MFA already, or what the second step is. */
  mfaStep: async (): Promise<IStaffMfaStep | "done"> => {
    const auth = staffClient().auth;
    const level = await auth.mfa.getAuthenticatorAssuranceLevel();
    fail(level.error, "Couldn't check the second sign-in step.");
    if (level.data?.currentLevel === "aal2") return "done";

    const factors = await auth.mfa.listFactors();
    fail(factors.error, "Couldn't read your authenticator set-up.");
    const verified = factors.data?.totp.find((f) => f.status === "verified");
    if (verified) return { kind: "verify", factorId: verified.id };

    // A set-up abandoned half-way blocks a new one with the same name.
    for (const stale of factors.data?.all.filter((f) => f.factor_type === "totp" && f.status !== "verified") ?? []) {
      await auth.mfa.unenroll({ factorId: stale.id });
    }
    const enrolled = await auth.mfa.enroll({ factorType: "totp", friendlyName: "SPCT staff" });
    fail(enrolled.error, "Couldn't start the authenticator set-up.");
    return {
      kind: "enroll",
      factorId: enrolled.data!.id,
      qrCode: enrolled.data!.totp.qr_code,
      secret: enrolled.data!.totp.secret,
    };
  },

  /** Checks the 6-digit code; the session is then at the MFA level. */
  verifyCode: async (factorId: string, code: string) => {
    const { error } = await staffClient().auth.mfa.challengeAndVerify({ factorId, code });
    fail(error, "That code didn't work. Try the current one.");
  },

  /** The access token to exchange for the staff session. */
  accessToken: async (): Promise<string> => {
    const { data, error } = await staffClient().auth.getSession();
    fail(error, "Your sign-in expired. Start again.");
    if (!data.session) throw { status: 401, code: "unauthenticated", message: "Your sign-in expired. Start again." };
    return data.session.access_token;
  },

  signOut: async () => {
    if (isSupabaseConfigured) await staffClient().auth.signOut({ scope: "local" });
  },
};
