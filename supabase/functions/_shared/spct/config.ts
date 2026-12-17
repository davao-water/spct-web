import { FieldCipher, fromB64 } from "./crypto.ts";

export type MailMode = "capture" | "sandbox" | "live";

export interface SpctConfig {
  gatewaySecret: Uint8Array<ArrayBuffer>;
  lookupKey: Uint8Array<ArrayBuffer>;
  cipher: FieldCipher;
  mailMode: MailMode;
  /** Staff sessions need a Supabase login that passed MFA (aal2). Only local development may turn it off. */
  requireMfa: boolean;
  /** Local-development helpers (reading captured mail; on PGlite, the rehearsal sign-in). The Edge Function never sets it. */
  devTools: boolean;
  /** "pglite" only in local development; the rehearsal sign-in exists only there. */
  dbMode: "postgres" | "pglite";
  supabaseUrl?: string;
}

function key32(name: string, value: string | undefined): Uint8Array<ArrayBuffer> {
  const raw = value ? fromB64(value) : new Uint8Array();
  if (raw.length < 32) throw new Error(`${name} must be at least 32 random bytes, base64.`);
  return raw;
}

/** Reads the server configuration; throws on anything missing so a misconfigured server fails closed. */
export function loadConfig(
  env: (name: string) => string | undefined,
  dbMode: SpctConfig["dbMode"],
  allowDevTools: boolean,
): SpctConfig {
  const mailMode = (env("SPCT_MAIL_MODE") ?? "capture") as MailMode;
  if (!["capture", "sandbox", "live"].includes(mailMode)) throw new Error("SPCT_MAIL_MODE must be capture, sandbox or live.");
  const devTools = allowDevTools && mailMode === "capture" && env("SPCT_DEV_TOOLS") === "true";
  return {
    gatewaySecret: key32("SPCT_GATEWAY_SECRET", env("SPCT_GATEWAY_SECRET")),
    lookupKey: key32("SPCT_LOOKUP_KEY", env("SPCT_LOOKUP_KEY")),
    cipher: new FieldCipher(env("SPCT_ENCRYPTION_KEY") ?? ""),
    mailMode,
    requireMfa: !(devTools && env("SPCT_REQUIRE_MFA") === "false"),
    devTools,
    dbMode,
    supabaseUrl: env("SUPABASE_URL"),
  };
}
