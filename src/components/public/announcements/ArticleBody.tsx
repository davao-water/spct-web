import { LuCreditCard } from "react-icons/lu";
import type { IMarkdownBlock } from "../../../utils/markdown.utils";
import * as styles from "../../../styles/public/announcements.css";
import BannerHeading from "../common/BannerHeading";
import InlineText from "../common/InlineText";

const Block = ({ block, lead }: { block: IMarkdownBlock; lead: boolean }) => {
  switch (block.kind) {
    case "paragraph":
      return (
        <p className={lead ? styles.lead : styles.paragraph}>
          <InlineText parts={block.inline} />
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
                <InlineText parts={item} />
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
              <InlineText parts={item} />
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
            <InlineText parts={block.inline} />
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
