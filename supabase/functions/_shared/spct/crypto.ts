// WebCrypto only, so the same code runs in the Deno Edge Function and in Node.
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function toB64url(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (const b of view) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64(text: string): Uint8Array<ArrayBuffer> {
  const normal = text.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normal + "=".repeat((4 - (normal.length % 4)) % 4));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function randomBytes(n: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(n));
}

/** A high-entropy opaque token (256 bits). */
export const randomToken = (bytes = 32) => toB64url(randomBytes(bytes));

/** `n` decimal digits, uniformly (rejection sampling, so no modulo bias). */
export function randomDigits(n: number): string {
  let out = "";
  while (out.length < n) {
    const [b] = randomBytes(1);
    if (b < 250) out += String(b % 10);
  }
  return out;
}

// Crockford base32 without I, L, O, U: readable aloud and on paper.
const REF_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export function randomReference(length = 8): string {
  let out = "";
  while (out.length < length) {
    const [b] = randomBytes(1);
    if (b < 224) out += REF_ALPHABET[b % 32];
  }
  return out;
}

export async function sha256(data: string | Uint8Array<ArrayBuffer>): Promise<string> {
  const bytes = typeof data === "string" ? encoder.encode(data) : data;
  return toB64url(await crypto.subtle.digest("SHA-256", bytes));
}

const hmacKeys = new Map<string, Promise<CryptoKey>>();
function hmacKey(secret: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const id = toB64url(secret);
  let key = hmacKeys.get(id);
  if (!key) {
    key = crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    hmacKeys.set(id, key);
  }
  return key;
}

export async function hmac(secret: Uint8Array<ArrayBuffer>, data: string): Promise<string> {
  return toB64url(await crypto.subtle.sign("HMAC", await hmacKey(secret), encoder.encode(data)));
}

/** Compares two strings without leaking where they differ. */
export function safeEqual(a: string, b: string): boolean {
  const x = encoder.encode(a);
  const y = encoder.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** JSON with sorted keys, so the same input always hashes the same. */
export function stableJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(",")}}`;
}

/**
 * Field encryption with key versions. A ciphertext reads `v1.<iv>.<data>`, and
 * is bound to its event and column, so it can't be moved to another row type.
 */
export class FieldCipher {
  private readonly keys = new Map<string, Promise<CryptoKey>>();
  private readonly current: string;

  /** `spec` is "v2:<base64 key>,v1:<base64 key>"; the first is used to encrypt. */
  constructor(spec: string) {
    const parts = spec.split(",").map((s) => s.trim()).filter(Boolean);
    if (!parts.length) throw new Error("SPCT_ENCRYPTION_KEY is empty.");
    for (const part of parts) {
      const [version, key] = part.split(":");
      const raw = key ? fromB64(key) : new Uint8Array();
      if (!version || raw.length !== 32) throw new Error("SPCT_ENCRYPTION_KEY needs version:base64 32-byte keys.");
      this.keys.set(version, crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]));
    }
    this.current = parts[0].split(":")[0];
  }

  async encrypt(plain: string, context: string): Promise<string> {
    const iv = randomBytes(12);
    const key = await this.keys.get(this.current)!;
    const data = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: encoder.encode(context) },
      key,
      encoder.encode(plain),
    );
    return `${this.current}.${toB64url(iv)}.${toB64url(data)}`;
  }

  async decrypt(cipher: string, context: string): Promise<string> {
    const [version, iv, data] = cipher.split(".");
    const key = this.keys.get(version);
    if (!key || !iv || !data) throw new Error("Unreadable ciphertext.");
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(iv), additionalData: encoder.encode(context) },
      await key,
      fromB64(data),
    );
    return decoder.decode(plain);
  }
}
