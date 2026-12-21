/**
 * The constrained rich text website content uses: paragraphs, "## " headings, "- " and "1. " lists,
 * "> " notes, **bold** and [links](https://…). It is the Markdown subset the public pages already
 * read into their own components (src/utils/markdown.utils.ts), so nothing in a body is ever
 * rendered as HTML. Sanitizing means: parse it, refuse what isn't allowed, and write it back out in
 * one canonical form, so the stored text is exactly what every preview and the public site show.
 */

export interface RichTextResult {
  text: string;
  /** Why the text was refused; undefined when it is fine. */
  problem?: string;
}

const HEADING = /^#{1,6}\s+(.*)$/;
const STEP = /^\d+[.)]\s+(.*)$/;
const BULLET = /^[-*•]\s+(.*)$/;
const QUOTE = /^>\s?(.*)$/;
const LINK = /\[([^\]]*)\]\(([^)]*)\)/g;
// Control characters other than tab and newline, and the bidirectional overrides that can disguise text.
// eslint-disable-next-line no-control-regex -- matching control characters is the point: they are removed
const UNSAFE_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]/g;

/** Text with the unsafe characters removed: for any staff-written text shown to people or mailed. */
export const stripUnsafe = (text: string) => text.replace(UNSAFE_CHARS, "");

/** Site paths, https and mailto only. A site path never starts with "//" (that would leave the site). */
export function safeHref(href: string): boolean {
  if (/^\/(?!\/)[^\s]*$/.test(href)) return true;
  if (/^https:\/\/[^\s/]+\.[^\s]+$/i.test(href)) return true;
  return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(href);
}

function inline(text: string, problems: string[]): string {
  const out = text.replace(LINK, (_whole, label: string, href: string) => {
    const name = label.trim();
    const target = href.trim();
    if (!name) problems.push("Give every link some text.");
    else if (!safeHref(target)) problems.push(`“${target || "(empty)"}” isn’t an allowed link. Use an https:// address, a site path like /faqs, or mailto:.`);
    return `[${name}](${target})`;
  });
  // An unpaired ** would make the rest of the line bold on the site: drop the stray one.
  const pairs = out.split("**").length - 1;
  return pairs % 2 === 1 ? out.replace(/\*\*(?!.*\*\*)/, "") : out;
}

/**
 * Normalizes and checks rich text. `max` counts the visible characters (markup excluded), like the
 * editor's counter.
 */
export function sanitizeRichText(raw: string, max: number): RichTextResult {
  const problems: string[] = [];
  const lines = raw.normalize("NFC").replace(UNSAFE_CHARS, "").replace(/\r\n?/g, "\n").split("\n");
  const blocks: string[] = [];
  let paragraph: string[] = [];
  let list: { kind: "steps" | "bullets"; items: string[] } | undefined;

  const flushParagraph = () => {
    if (paragraph.length) blocks.push(inline(paragraph.join(" "), problems));
    paragraph = [];
  };
  const flushList = () => {
    if (list) {
      blocks.push(list.items.map((item, i) => `${list!.kind === "steps" ? `${i + 1}.` : "-"} ${inline(item, problems)}`).join("\n"));
    }
    list = undefined;
  };
  const flush = () => {
    flushParagraph();
    flushList();
  };

  let quote: string[] = [];
  const flushQuote = () => {
    if (quote.length) blocks.push(`> ${inline(quote.join(" "), problems)}`);
    quote = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+/g, " ").trim();
    let m: RegExpMatchArray | null;
    if (!line) {
      flush();
      flushQuote();
    } else if ((m = line.match(HEADING))) {
      flush();
      flushQuote();
      if (m[1].trim()) blocks.push(`## ${inline(m[1].trim(), problems)}`);
    } else if ((m = line.match(STEP)) || (m = line.match(BULLET))) {
      const kind = STEP.test(line) ? "steps" : "bullets";
      flushParagraph();
      flushQuote();
      if (list && list.kind !== kind) flushList();
      list ??= { kind, items: [] };
      if (m[1].trim()) list.items.push(m[1].trim());
    } else if ((m = line.match(QUOTE))) {
      flush();
      if (m[1].trim()) quote.push(m[1].trim());
    } else {
      flushList();
      flushQuote();
      paragraph.push(line);
    }
  }
  flush();
  flushQuote();

  const text = blocks.join("\n\n");
  const visible = plainText(text).length;
  if (visible > max) problems.push(`Keep it under ${max} characters (now ${visible}).`);
  return { text, problem: problems[0] };
}

/** The words without markup: for search and social descriptions, summaries and the length limit. */
export function plainText(text: string): string {
  return text
    .split("\n")
    .map((line) => {
      const words = line.replace(/^(##\s+|>\s?|\d+\.\s+|-\s+)/, "");
      // Headings and list items stand alone in the text; run together they would read as one sentence.
      const standalone = words !== line && !line.startsWith(">");
      return standalone && words.trim() && !/[.!?:;…]\**$/.test(words.trim()) ? `${words.trim()}.` : words;
    })
    .join(" ")
    .replace(LINK, "$1")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
