import { createRemoteJWKSet, jwtVerify } from "jose";
import type { StaffClaims } from "../supabase/functions/_shared/spct/context.ts";

/** Verifies a Supabase Auth access token against the project's published signing keys. */
export function supabaseTokenVerifier(supabaseUrl: string) {
  const issuer = `${supabaseUrl.replace(/\/$/, "")}/auth/v1`;
  const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
  return async (token: string): Promise<StaffClaims> => {
    const { payload } = await jwtVerify(token, jwks, { issuer, audience: "authenticated" });
    if (typeof payload.sub !== "string") throw new Error("no subject");
    return { sub: payload.sub, email: payload.email as string | undefined, aal: payload.aal as string | undefined };
  };
}
