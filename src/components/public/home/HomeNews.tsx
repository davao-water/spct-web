import { Link } from "react-router";
import type { IHomeNews, IHomeView } from "../../../hook/public/home.hook";
import { classNames, useSvgId } from "../../../hook/public/home.hook";
import { announcementsPath } from "../../../routes/common/main.route";
import * as styles from "../../../styles/public/home.css";
import { container, onlyPhone, onlyWide } from "../../../styles/public/public.css";
import BannerHeading from "../common/BannerHeading";
import { WovenCorner } from "../ornaments/Ornaments";
import { ImageIcon } from "./illustrations/CtaArt";
import { OutlineLink, Reveal } from "./Reveal";

/** Diagonal hatching behind a cover that has no image yet. */
const Hatching = () => {
  const id = useSvgId("news-hatch");
  return (
    <svg className={styles.fill} aria-hidden>
      <defs>
        <pattern id={id} width={16} height={16} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={16} height={16} fill="#EFE6D8" />
          <rect width={8} height={16} fill="#E9DECD" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
};

const NewsCard = ({ item }: { item: IHomeNews }) => (
  <Link to={announcementsPath} className={styles.newsCard}>
    <span className={styles.newsCover}>
      {item.imageUrl ? (
        <img src={item.imageUrl} alt="" className={styles.newsCoverImage} />
      ) : (
        <>
          <Hatching />
          <span className={styles.newsPlaceholder} aria-hidden>
            <ImageIcon className={styles.newsPlaceholderIcon} />
            IMAGE
          </span>
        </>
      )}
      <span className={classNames(styles.layer, onlyWide)} aria-hidden>
        <WovenCorner size={94} corner="top-left" />
      </span>
      <span className={classNames(styles.layer, onlyPhone)} aria-hidden>
        <WovenCorner size={36} corner="top-left" />
      </span>
      <span className={classNames(styles.newsTag, styles.newsTagOnCover, styles.newsTagColor[item.tag])}>{item.tag}</span>
    </span>
    <span className={styles.newsRule} aria-hidden />
    <span className={styles.newsBody}>
      <span className={classNames(styles.newsTag, styles.newsTagInline, styles.newsTagColor[item.tag])} aria-hidden>
        {item.tag}
      </span>
      <span className={styles.newsDate}>{item.dateLabel}</span>
      <span className={styles.newsTitle}>{item.title}</span>
      <span className={styles.newsExcerpt}>{item.excerpt}</span>
      <span className={styles.newsMore} aria-hidden>
        Read more →
      </span>
    </span>
  </Link>
);

type IProps = { view: IHomeView };

/** The three latest announcements. */
const HomeNews = ({ view }: IProps) => {
  if (view.news.length === 0) return null;
  return (
    <section aria-label="Latest news" className={classNames(container, styles.section)}>
      <Reveal>
        <BannerHeading overline="What’s new" title="Latest news" />
      </Reveal>
      <ul className={styles.newsGrid}>
        {view.news.map((item, i) => (
          <li key={item.id}>
            <Reveal card delay={i * 90} className={styles.fullHeight}>
              <NewsCard item={item} />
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
