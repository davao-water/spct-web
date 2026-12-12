import type { IAnnouncementCardView } from "../../../hook/public/announcements.hook";
import { classNames } from "../../../hook/public/home.hook";
import { announcementsPath } from "../../../routes/common/main.route";
import * as cards from "../../../styles/public/announcements.css";
import * as styles from "../../../styles/public/home.css";
import { container } from "../../../styles/public/public.css";
import AnnouncementCard from "../announcements/AnnouncementCard";
import BannerHeading from "../common/BannerHeading";
import { OutlineLink, Reveal } from "./Reveal";

type IProps = { news: IAnnouncementCardView[] };

/** The three latest announcements. */
const HomeNews = ({ news }: IProps) => {
  if (news.length === 0) return null;
  return (
    <section aria-label="Latest news" className={classNames(container, styles.section)}>
      <Reveal>
        <BannerHeading overline="What’s new" title="Latest news" />
      </Reveal>
      <ul className={cards.grid}>
        {news.map((item, i) => (
          <li key={item.id}>
            <Reveal card delay={i * 90} className={cards.fullHeight}>
              <AnnouncementCard item={item} withSummary />
            </Reveal>
          </li>
        ))}
      </ul>
      <div className={styles.linkRow}>
        <OutlineLink to={announcementsPath}>All announcements</OutlineLink>
      </div>
    </section>
  );
};

export default HomeNews;
