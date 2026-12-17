/** Trims, joins runs of spaces and uses composed Unicode, so "Peña" is stored one way. */
export const cleanText = (value: string) => value.normalize("NFC").replace(/\s+/g, " ").trim();

/** Letters only, no accents, lower case: "Peña-Dela Cruz" → "penadelacruz". */
export const fold = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

/** Two registrations with the same key are a possible duplicate; it is never proof. */
export const matchKey = (first: string, last: string, batch: number) => `${fold(first)}|${fold(last)}|${batch}`;

export const normalizeEmail = (value: string) => value.trim().toLowerCase();

/** Philippine mobiles to +639XXXXXXXXX; anything else keeps + and its digits. */
export function normalizePhone(value: string): string | null {
  const digits = value.replace(/[^\d+]/g, "");
  const bare = digits.replace(/^\+/, "");
  if (/^09\d{9}$/.test(bare)) return `+63${bare.slice(1)}`;
  if (/^639\d{9}$/.test(bare)) return `+${bare}`;
  if (/^9\d{9}$/.test(bare)) return `+63${bare}`;
  if (digits.startsWith("+") && /^\d{7,15}$/.test(bare)) return `+${bare}`;
  return null;
}
