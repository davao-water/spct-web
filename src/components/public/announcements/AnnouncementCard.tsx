import { Link } from "react-router";
import { classNames } from "../../../hook/public/home.hook";
import type { IAnnouncementCardView } from "../../../hook/public/announcements.hook";
import * as styles from "../../../styles/public/announcements.css";
import AnnouncementCover from "./AnnouncementCover";
import CategoryTag from "./CategoryTag";

type IProps = {
  item: IAnnouncementCardView;
  /** The home page's cards carry the summary; the list's grid doesn't. */
  withSummary?: boolean;
};

/** A cover, gold rule, date and title linking to the article; a thumbnail row on phones. */
const AnnouncementCard = ({ item, withSummary }: IProps) => (
  <Link to={item.to} className={styles.card}>
    <AnnouncementCover url={item.coverUrl} className={styles.cardCover} corner={[94, 36]} smallOnPhone />
    <CategoryTag category={item.category} className={classNames(styles.tagOnCover, styles.cardTagOnCover)} />
    <span className={classNames(styles.goldRule, styles.cardRule)} aria-hidden />
    <span className={styles.cardBody}>
      <CategoryTag category={item.category} className={styles.cardTagInline} />
      <span className={styles.cardDate}>{item.dateLabel}</span>
      <span className={styles.cardTitle}>{item.title}</span>
      {withSummary && item.summary && <span className={styles.cardSummary}>{item.summary}</span>}
      <span className={classNames(styles.readMore, styles.cardReadMore)} aria-hidden>
        Read more →
      </span>
    </span>
  </Link>
);

export default AnnouncementCard;
