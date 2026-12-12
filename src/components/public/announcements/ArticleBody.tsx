import { Fragment } from "react";
import { LuCreditCard } from "react-icons/lu";
import { Link } from "react-router";
import type { IInline, IMarkdownBlock } from "../../../utils/markdown.utils";
import * as styles from "../../../styles/public/announcements.css";
import BannerHeading from "../common/BannerHeading";

const Inline = ({ parts }: { parts: IInline[] }) => (
  <>
    {parts.map((part, i) => {
      if (part.kind === "bold") return <strong key={i}>{part.text}</strong>;
      if (part.kind === "text") return <Fragment key={i}>{part.text}</Fragment>;
      if (part.href.startsWith("/"))
        return (
          <Link key={i} to={part.href}>
            {part.text}
          </Link>
        );
      const external = /^https?:/i.test(part.href);
      return (
        <a key={i} href={part.href} {...(external && { target: "_blank", rel: "noopener noreferrer" })}>
          {part.text}
        </a>
      );
    })}
  </>
);

const Block = ({ block, lead }: { block: IMarkdownBlock; lead: boolean }) => {
  switch (block.kind) {
    case "paragraph":
      return (
        <p className={lead ? styles.lead : styles.paragraph}>
          <Inline parts={block.inline} />
        </p>
      );
    case "heading":
      return (
        <BannerHeading align="start" overline={block.steps ? "Step by step" : undefined} title={block.text} style={{ marginTop: 8 }} />
      );
    case "steps":
      return (
        <ol className={styles.steps}>
          {block.items.map((item, i) => (
            <li key={i} className={styles.step}>
              <span className={styles.stepNumber} aria-hidden>
                {i + 1}
              </span>
              <span>
                <Inline parts={item} />
              </span>
            </li>
          ))}
        </ol>
      );
    case "bullets":
      return (
        <ul className={styles.bullets}>
          {block.items.map((item, i) => (
            <li key={i}>
              <Inline parts={item} />
            </li>
          ))}
        </ul>
      );
    case "note":
      return (
        <aside className={styles.note}>
          <span className={styles.noteIcon} aria-hidden>
            <LuCreditCard />
          </span>
          <span>
            <Inline parts={block.inline} />
          </span>
        </aside>
      );
  }
};

/** An announcement's body in the design's pieces: lead, ribbon headings, step cards, a note. */
const ArticleBody = ({ blocks }: { blocks: IMarkdownBlock[] }) => (
  <>
    {blocks.map((block, i) => (
      <Block key={i} block={block} lead={i === 0} />
    ))}
  </>
);

export default ArticleBody;
