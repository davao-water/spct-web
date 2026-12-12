/**
 * The small slice of Markdown that announcement bodies use, read into blocks
 * the article page draws in the design's own pieces (step cards, a note
 * callout) rather than as raw HTML — so nothing in a body can inject markup.
 */

export type IInline =
  | { kind: "text"; text: string }
  | { kind: "bold"; text: string }
  | { kind: "link"; text: string; href: string };

export type IMarkdownBlock =
  | { kind: "paragraph"; inline: IInline[] }
  /** `steps`: the heading introduces a numbered list, so it gets "Step by step" above it. */
  | { kind: "heading"; text: string; steps: boolean }
  | { kind: "steps"; items: IInline[][] }
  | { kind: "bullets"; items: IInline[][] }
  /** A "> " line: drawn as the gold callout. */
  | { kind: "note"; inline: IInline[] };

const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Site paths and web or mail links only; anything else stays plain text. */
const isSafeHref = (href: string) => /^(\/(?!\/)|https?:\/\/|mailto:)/i.test(href);

export const parseInline = (text: string): IInline[] => {
  const out: IInline[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const at = match.index ?? 0;
    if (at > last) out.push({ kind: "text", text: text.slice(last, at) });
    const [whole, bold, label, href] = match;
    if (bold !== undefined) out.push({ kind: "bold", text: bold });
    else if (isSafeHref(href)) out.push({ kind: "link", text: label, href });
    else out.push({ kind: "text", text: label });
    last = at + whole.length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
};

const HEADING = /^#{1,6}\s+(.*)$/;
const STEP = /^\d+[.)]\s+(.*)$/;
const BULLET = /^[-*]\s+(.*)$/;
const QUOTE = /^>\s?(.*)$/;

export const parseMarkdown = (source: string): IMarkdownBlock[] => {
  const blocks: IMarkdownBlock[] = [];
  let paragraph: string[] = [];
  let quote: string[] = [];

  const flush = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", inline: parseInline(paragraph.join(" ")) });
    if (quote.length) blocks.push({ kind: "note", inline: parseInline(quote.join(" ")) });
    paragraph = [];
    quote = [];
  };

  const addItem = (kind: "steps" | "bullets", text: string) => {
    flush();
    const previous = blocks[blocks.length - 1];
    if (previous?.kind === kind) previous.items.push(parseInline(text));
    else blocks.push({ kind, items: [parseInline(text)] });
  };

  for (const raw of source.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    let match: RegExpMatchArray | null;
    if (!line) flush();
    else if ((match = line.match(HEADING))) {
      flush();
      blocks.push({ kind: "heading", text: match[1].trim(), steps: false });
    } else if ((match = line.match(STEP))) addItem("steps", match[1]);
    else if ((match = line.match(BULLET))) addItem("bullets", match[1]);
    else if ((match = line.match(QUOTE))) {
      if (paragraph.length) flush();
      quote.push(match[1]);
    } else {
      if (quote.length) flush();
      paragraph.push(line);
    }
  }
  flush();

  blocks.forEach((block, i) => {
    if (block.kind === "heading") block.steps = blocks[i + 1]?.kind === "steps";
  });
  return blocks;
};

/** Whole minutes at an easy 200 words a minute, never less than one. */
export const readingMinutes = (text: string) =>
  Math.max(1, Math.ceil((text.match(/\S+/g)?.length ?? 0) / 200));
