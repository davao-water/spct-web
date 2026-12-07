import type { IAccountResponse } from "../models/data/account/account.response";

/**
 * "RAYMOND B. SUNGA" → "Raymond B. Sunga". Only all-caps text is recased, so a
 * name the directory already spells in mixed case ("de la Cruz", "McArthur")
 * is left exactly as it is.
 */
export const toDisplayCase = (value?: string | null) => {
  const text = (value ?? "").trim();
  if (!text || text !== text.toUpperCase()) return text;
  return (
    text
      .toLowerCase()
      .replace(/(^|[\s\-'.])(\p{L})/gu, (_, before: string, letter: string) =>
        `${before}${letter.toUpperCase()}`,
      )
      // Grades and suffixes stay in capitals: "Cashier III", "Jose Cruz IV".
      .replace(/\b(i{1,3}|iv|vi{0,3}|ix|x)\b/gi, (numeral) =>
        numeral.toUpperCase(),
      )
  );
};

/** First name, middle initial and last name: "Raymond B. Sunga". */
export const accountFullName = (account?: IAccountResponse) => {
  if (!account) return "";
  const middle = account.middleName?.trim();
  return toDisplayCase(
    [account.firstName, middle ? `${middle[0]}.` : "", account.lastName]
      .map((part) => part?.trim())
      .filter(Boolean)
      .join(" "),
  );
};

/** "RS" — what the avatar shows when there is no ID photo. */
export const accountInitials = (account?: IAccountResponse) =>
  [account?.firstName, account?.lastName]
    .map((part) => part?.trim()?.[0] ?? "")
    .join("")
    .toUpperCase();
