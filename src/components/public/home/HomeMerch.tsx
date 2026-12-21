import { Link } from "react-router";
import type { IHomeMerchView } from "../../../hook/public/home.hook";
import { classNames } from "../../../hook/public/home.hook";
import { merchandisePath } from "../../../routes/common/main.route";
import * as cards from "../../../styles/public/announcements.css";
import * as styles from "../../../styles/public/home.css";
import { container } from "../../../styles/public/public.css";
import BannerHeading from "../common/BannerHeading";
import { OutlineLink, Reveal } from "./Reveal";

type IProps = { merch: IHomeMerchView[] };

/** The merchandise staff feature in Website content; each card opens the merchandise page. */
const HomeMerch = ({ merch }: IProps) => (
  <section aria-label="Merchandise" className={classNames(container, styles.section)}>
    <Reveal>
      <BannerHeading overline="Homecoming merchandise" title="Take SPCT home" />
    </Reveal>
    <ul className={cards.grid}>
      {merch.map((item, i) => (
        <li key={item.id}>
          <Reveal card delay={i * 90} className={cards.fullHeight}>
            <Link to={merchandisePath} className={cards.card}>
              <span className={cards.goldRule} aria-hidden />
              <span className={cards.cardBody}>
                <span className={cards.cardDate}>{item.product}</span>
                <span className={cards.cardTitle}>{item.title}</span>
                {item.summary && <span className={cards.cardSummary}>{item.summary}</span>}
                <span className={cards.readMore} aria-hidden>
                  See merchandise →
                </span>
              </span>
            </Link>
          </Reveal>
        </li>
      ))}
    </ul>
    <div className={styles.linkRow}>
      <OutlineLink to={merchandisePath}>All merchandise</OutlineLink>
    </div>
  </section>
);

export default HomeMerch;
