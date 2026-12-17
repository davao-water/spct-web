import { describe, expect, it } from "vitest";
import { isValidPhone, nameProblem, parseNameLine, parseNameLines } from "./registration.utils";

describe("parseNameLine", () => {
  it("reads “First Last” and “Last, First”", () => {
    expect(parseNameLine("Maria Santos").name).toEqual({ first: "Maria", last: "Santos" });
    expect(parseNameLine("Santos,  Maria Luisa").name).toEqual({ first: "Maria Luisa", last: "Santos" });
  });

  it("keeps compound surnames and suffixes", () => {
    expect(parseNameLine("Juan Carlos Dela Cruz").name).toEqual({ first: "Juan Carlos", last: "Dela Cruz" });
    expect(parseNameLine("Dela Cruz, Juan Jr.").name).toEqual({ first: "Juan", last: "Dela Cruz", suffix: "Jr." });
    expect(parseNameLine("Pedro Reyes III").name).toEqual({ first: "Pedro", last: "Reyes", suffix: "III" });
  });

  it("accepts accents and apostrophes, refuses digits and lone words", () => {
    expect(parseNameLine("José O’Neil").name).toEqual({ first: "José", last: "O’Neil" });
    expect(parseNameLine("Ana 2").error).toBe("Use letters, spaces, hyphens, apostrophes and periods.");
    expect(parseNameLine("Plato").error).toContain("Add a last name");
  });
});

describe("parseNameLines", () => {
  it("skips blank lines, flags repeats and anything past the limit", () => {
    const rows = parseNameLines("Sam Lee\n\nJo Kim\nsam lee\nAl Go\n", [{ first: "Jo", last: "Kim" }], 1);
    expect(rows.map((r) => [r.line, r.error ?? "ok"])).toEqual([
      [1, "ok"],
      [3, "Already in your list."],
      [4, "Already in your list."],
      [5, "Over the classmate limit."],
    ]);
  });
});

describe("checks shared with the server", () => {
  it("phones", () => {
    expect(isValidPhone("0917 123 4567")).toBe(true);
    expect(isValidPhone("+1 415 555 0100")).toBe(true);
    expect(isValidPhone("12345")).toBe(false);
  });

  it("name parts", () => {
    expect(nameProblem("", "a first name", true)).toBe("Enter a first name.");
    expect(nameProblem("", "a middle name", false)).toBe("");
    expect(nameProblem("Ma. Luisa", "a first name", true)).toBe("");
  });
});
