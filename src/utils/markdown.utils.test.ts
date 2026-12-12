import { describe, expect, it } from "vitest";
import { parseInline, parseMarkdown, readingMinutes } from "./markdown.utils";

describe("parseMarkdown", () => {
  it("reads the seeded payment announcement into the design's blocks", () => {
    const body = [
      "Every payment is checked by hand.",
      "",
      "## How to send it",
      "1. Open [My registration](/spct/alumni/my-registration).",
      "2. Add your reference number.",
      "",
      "> **Paid by cash?** Nothing to upload.",
    ].join("\n");

    expect(parseMarkdown(body)).toEqual([
      { kind: "paragraph", inline: [{ kind: "text", text: "Every payment is checked by hand." }] },
      { kind: "heading", text: "How to send it", steps: true },
      {
        kind: "steps",
        items: [
          [
            { kind: "text", text: "Open " },
            { kind: "link", text: "My registration", href: "/spct/alumni/my-registration" },
            { kind: "text", text: "." },
          ],
          [{ kind: "text", text: "Add your reference number." }],
        ],
      },
      {
        kind: "note",
        inline: [
          { kind: "bold", text: "Paid by cash?" },
          { kind: "text", text: " Nothing to upload." },
        ],
      },
    ]);
  });

  it("joins wrapped lines into one paragraph and splits on blank lines", () => {
    const blocks = parseMarkdown("One line\nwraps here.\n\nSecond.");
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toEqual({ kind: "paragraph", inline: [{ kind: "text", text: "One line wraps here." }] });
  });

  it("only marks a heading as steps when a numbered list follows it", () => {
    expect(parseMarkdown("## Where\nInside campus.")[0]).toEqual({ kind: "heading", text: "Where", steps: false });
  });

  it("keeps bullet lists apart from numbered ones", () => {
    expect(parseMarkdown("- Gold\n- Silver").map((b) => b.kind)).toEqual(["bullets"]);
  });
});

describe("parseInline", () => {
  it("drops links that aren't site paths or web or mail links", () => {
    expect(parseInline("[x](javascript:alert)")).toEqual([{ kind: "text", text: "x" }]);
    expect(parseInline("[x](//evil.example)")).toEqual([{ kind: "text", text: "x" }]);
    expect(parseInline("[x](https://spct.edu.ph)")).toEqual([{ kind: "link", text: "x", href: "https://spct.edu.ph" }]);
  });
});

describe("readingMinutes", () => {
  it("rounds up and never says zero", () => {
    expect(readingMinutes("")).toBe(1);
    expect(readingMinutes(Array(201).fill("word").join(" "))).toBe(2);
  });
});
