import { invalid } from "./errors.ts";
import { cleanText, normalizeEmail, normalizePhone } from "./normalize.ts";

/** Collects every field problem, so one response names them all. */
export class Fields {
  readonly errors: Record<string, string> = {};
  add(path: string, message: string) {
    if (!this.errors[path]) this.errors[path] = message;
  }
  get ok() {
    return Object.keys(this.errors).length === 0;
  }
  throwIfAny() {
    if (!this.ok) throw invalid(this.errors);
  }
}

type Obj = Record<string, unknown>;

export function object(value: unknown, path: string, allowed: string[], f: Fields): Obj {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    f.add(path || "body", "Send an object.");
    return {};
  }
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) f.add(path ? `${path}.${key}` : key, "Not an accepted field.");
  }
  return value as Obj;
}

export function text(
  value: unknown,
  path: string,
  f: Fields,
  opts: { required?: boolean; max?: number; label?: string } = {},
): string | undefined {
  if (value === undefined || value === null || (typeof value === "string" && !value.trim())) {
    if (opts.required) f.add(path, `Enter ${opts.label ?? "this"}.`);
    return undefined;
  }
  if (typeof value !== "string") {
    f.add(path, "Send text.");
    return undefined;
  }
  const out = cleanText(value);
  if (out.length > (opts.max ?? 200)) f.add(path, `Keep it under ${opts.max ?? 200} characters.`);
  return out;
}

export function integer(value: unknown, path: string, f: Fields, opts: { required?: boolean; min?: number; max?: number } = {}) {
  if (value === undefined || value === null) {
    if (opts.required) f.add(path, "Enter a number.");
    return undefined;
  }
  if (typeof value !== "number" || !Number.isInteger(value)) {
    f.add(path, "Send a whole number.");
    return undefined;
  }
  if (opts.min !== undefined && value < opts.min) f.add(path, `Use ${opts.min} or more.`);
  if (opts.max !== undefined && value > opts.max) f.add(path, `Use ${opts.max} or less.`);
  return value;
}

export function boolean(value: unknown, path: string, f: Fields, required = true): boolean | undefined {
  if (value === undefined && !required) return undefined;
  if (typeof value !== "boolean") {
    f.add(path, "Send true or false.");
    return undefined;
  }
  return value;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

export function uuid(value: unknown, path: string, f: Fields, required = true): string | undefined {
  if (value === undefined && !required) return undefined;
  if (!isUuid(value)) {
    f.add(path, "Send a valid id.");
    return undefined;
  }
  return value.toLowerCase();
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function email(value: unknown, path: string, f: Fields, required: boolean): string | undefined {
  const raw = text(value, path, f, { required, max: 254, label: "an email address" });
  if (raw === undefined) return undefined;
  const out = normalizeEmail(raw);
  if (!EMAIL.test(out)) f.add(path, "Enter a valid email address.");
  return out;
}

export function phone(value: unknown, path: string, f: Fields, required: boolean): string | undefined {
  const raw = text(value, path, f, { required, max: 30, label: "a mobile number" });
  if (raw === undefined) return undefined;
  const out = normalizePhone(raw);
  if (!out) f.add(path, "Enter a mobile number like 0917 123 4567.");
  return out ?? undefined;
}

// Letters in any script, combining marks, and the joiners real names use (Dela Cruz, O’Neil, Ma. Jr.).
const NAME = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u;

export interface PersonName {
  first: string;
  last: string;
  middle?: string;
  maiden?: string;
  suffix?: string;
  city?: string;
}

export function personName(value: unknown, path: string, f: Fields): PersonName {
  const o = object(value, path, ["first", "last", "middle", "maiden", "suffix", "city"], f);
  const part = (key: string, required: boolean, label: string) => {
    const at = path ? `${path}.${key}` : key;
    const out = text(o[key], at, f, { required, max: 80, label });
    if (out && key !== "city" && !NAME.test(out)) f.add(at, "Use letters, spaces, hyphens, apostrophes and periods.");
    return out;
  };
  return {
    first: part("first", true, "a first name") ?? "",
    last: part("last", true, "a last name") ?? "",
    middle: part("middle", false, "a middle name"),
    maiden: part("maiden", false, "a maiden name"),
    suffix: part("suffix", false, "a suffix"),
    city: part("city", false, "a city"),
  };
}

export function batchYear(value: unknown, path: string, f: Fields, min: number, max: number) {
  const out = integer(value, path, f, { required: true });
  if (out !== undefined && (out < min || out > max)) f.add(path, `Choose a graduation year from ${min} to ${max}.`);
  return out;
}

export function reason(body: unknown): string {
  const f = new Fields();
  const o = object(body, "", ["reason"], f);
  const out = text(o.reason, "reason", f, { required: true, max: 500, label: "a reason" });
  f.throwIfAny();
  return out!;
}
