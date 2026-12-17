import type { IPersonName } from "../models/data/spct/spct.common.model";

// The server's own rules (supabase/functions/_shared/spct/validate.ts), checked here first so a
// person hears about a problem beside the field rather than after submitting.

/** Letters in any script and the joiners real names use: Dela Cruz, O’Neil, Ma., Jr. */
export const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u;
export const NAME_MAX = 80;
export const NAME_MESSAGE = "Use letters, spaces, hyphens, apostrophes and periods.";

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The mobile numbers the server accepts: 0917…, 63917…, 917…, or any +country number. */
export const isValidPhone = (value: string) => {
  const digits = value.replace(/[^\d+]/g, "");
  const bare = digits.replace(/^\+/, "");
  return (
    /^09\d{9}$/.test(bare) ||
    /^639\d{9}$/.test(bare) ||
    /^9\d{9}$/.test(bare) ||
    (digits.startsWith("+") && /^\d{7,15}$/.test(bare))
  );
};

/** "" for a good name part, else what is wrong with it. */
export const nameProblem = (value: string | undefined, label: string, required: boolean) => {
  const text = (value ?? "").trim();
  if (!text) return required ? `Enter ${label}.` : "";
  if (text.length > NAME_MAX) return `Keep it under ${NAME_MAX} characters.`;
  return NAME_PATTERN.test(text) ? "" : NAME_MESSAGE;
};

/** "Juan M. Dela Cruz Jr." */
export const personFullName = (n: Partial<IPersonName>) =>
  [n.first, n.middle, n.last, n.suffix].map((p) => p?.trim()).filter(Boolean).join(" ");

/** The name parts with blanks left out, so optional fields stay absent in the request. */
export const cleanName = (n: Partial<IPersonName>): IPersonName => {
  const out: IPersonName = { first: (n.first ?? "").trim(), last: (n.last ?? "").trim() };
  for (const key of ["middle", "maiden", "suffix", "city"] as const) {
    const value = n[key]?.trim();
    if (value) out[key] = value;
  }
  return out;
};

const SUFFIXES = new Set(["jr", "jr.", "sr", "sr.", "ii", "iii", "iv", "v"]);
/** Words that start a Filipino or Spanish compound surname: "Juan Dela Cruz" is Juan + Dela Cruz. */
const PARTICLES = new Set(["de", "dela", "del", "della", "delos", "de los", "san", "sta.", "sta", "sto.", "sto", "santa", "santo", "van", "von", "la", "los"]);

export interface IParsedNameRow {
  line: number;
  text: string;
  name?: IPersonName;
  error?: string;
}

/** "Last, First Middle" or "First Last"; a trailing Jr./Sr./II… becomes the suffix. */
export const parseNameLine = (text: string): Omit<IParsedNameRow, "line"> => {
  const raw = text.replace(/\s+/g, " ").trim();
  let first = "";
  let last = "";
  let suffix: string | undefined;

  if (raw.includes(",")) {
    const parts = raw.split(",").map((p) => p.trim());
    if (parts.length > 3) return { text: raw, error: "Use one comma: “Last, First”." };
    last = parts[0];
    first = parts[1] ?? "";
    // "Dela Cruz, Juan, Jr." or "Dela Cruz Jr., Juan"
    if (parts[2]) suffix = parts[2];
    // "Dela Cruz Jr., Juan" or "Dela Cruz, Juan Jr."
    for (const part of ["last", "first"] as const) {
      const words = (part === "last" ? last : first).split(" ");
      if (!suffix && words.length > 1 && SUFFIXES.has(words[words.length - 1].toLowerCase())) {
        suffix = words.pop();
        if (part === "last") last = words.join(" ");
        else first = words.join(" ");
      }
    }
  } else {
    const words = raw.split(" ").filter(Boolean);
    if (words.length > 2 && SUFFIXES.has(words[words.length - 1].toLowerCase())) suffix = words.pop();
    if (words.length < 2) return { text: raw, error: "Add a last name: “First Last” or “Last, First”." };
    // The surname starts at the first particle after the first word, else it is the last word.
    let start = words.length - 1;
    for (let i = 1; i < words.length - 1; i += 1) {
      const pair = `${words[i]} ${words[i + 1]}`.toLowerCase();
      if (PARTICLES.has(words[i].toLowerCase()) || PARTICLES.has(pair)) {
        start = i;
        break;
      }
    }
    first = words.slice(0, start).join(" ");
    last = words.slice(start).join(" ");
  }

  const name = cleanName({ first, last, suffix });
  const error =
    nameProblem(name.first, "a first name", true) ||
    nameProblem(name.last, "a last name", true) ||
    nameProblem(name.suffix, "a suffix", false);
  return error ? { text: raw, error } : { text: raw, name };
};

const nameKey = (n: IPersonName) => `${n.first} ${n.last}`.toLowerCase().replace(/\s+/g, " ");

/**
 * One name per line, each checked on its own: blank lines are skipped, and a name already
 * listed (or repeated in the paste), or past the classmate limit, is flagged rather than added.
 */
export const parseNameLines = (input: string, existing: IPersonName[], room: number): IParsedNameRow[] => {
  const seen = new Set(existing.map(nameKey));
  let accepted = 0;
  return input
    .split(/\r?\n/)
    .map((text, i) => ({ text: text.trim(), line: i + 1 }))
    .filter((row) => row.text)
    .map(({ text, line }) => {
      const parsed = parseNameLine(text);
      if (!parsed.name) return { line, ...parsed };
      const key = nameKey(parsed.name);
      if (seen.has(key)) return { line, text: parsed.text, error: "Already in your list." };
      if (accepted >= room) return { line, text: parsed.text, error: "Over the classmate limit." };
      seen.add(key);
      accepted += 1;
      return { line, ...parsed };
    });
};

/** "May 16, 2027" in the event's own time zone. */
export const eventDateLabel = (startsAt: string, zone = "Asia/Manila") =>
  new Date(startsAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: zone });

/** Saves a canvas (a pass's full-size QR) as a PNG in the downloads. */
export const downloadCanvasPng = (canvas: HTMLCanvasElement, fileName: string) => {
  const link = document.createElement("a");
  link.download = fileName;
  link.href = canvas.toDataURL("image/png");
  link.click();
};
