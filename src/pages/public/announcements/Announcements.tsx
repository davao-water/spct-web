import { Skeleton } from "antd";
import { Link } from "react-router";
import AnnouncementCard from "../../../components/public/announcements/AnnouncementCard";
import AnnouncementCover from "../../../components/public/announcements/AnnouncementCover";
import CategoryTag from "../../../components/public/announcements/CategoryTag";
import Hero from "../../../components/public/common/Hero";
import { Reveal } from "../../../components/public/home/Reveal";
import { useAnnouncementsPage } from "../../../hook/public/announcements.hook";
import { classNames } from "../../../hook/public/home.hook";
import * as styles from "../../../styles/public/announcements.css";
import { container } from "../../../styles/public/public.css";

/** News and updates: filter by category; the newest is featured, the rest sit in a grid. */
const Announcements = () => {
  const { view, isLoading, pick } = useAnnouncementsPage();

  return (
    <>
      <Hero overline="News and updates" title="Announcements" />
      <section aria-label="Announcements" className={classNames(container, styles.listSection)}>
        {!view ? (
          isLoading ? (
            <Skeleton active title paragraph={{ rows: 8 }} />
          ) : (
            <p className={styles.empty}>We couldn’t load the announcements. Please refresh the page.</p>
          )
        ) : !view.featured ? (
          <p className={styles.empty}>Nothing has been announced yet. Check back soon.</p>
        ) : (
          <>
            {view.chips.length > 2 && (
              <div role="group" aria-label="Filter by category" className={styles.chips}>
                {view.chips.map((chip) => (
                  <button
                    key={chip.slug ?? "all"}
                    type="button"
                    aria-pressed={chip.on}
                    className={classNames(styles.chip, chip.on && styles.chipOn)}
                    onClick={() => pick(chip.slug)}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}

            <Reveal card key={view.featured.id}>
              <Link to={view.featured.to} className={styles.featured}>
                <span className={styles.featuredCoverWrap}>
                  <AnnouncementCover url={view.featured.coverUrl} className={styles.featuredCover} corner={[125, 70]} />
                  <CategoryTag
                    category={view.featured.category}
                    className={classNames(styles.tagOnCover, styles.featuredTagOnCover)}
                  />
                </span>
                <span className={classNames(styles.goldRule, styles.featuredRule)} aria-hidden />
                <span className={styles.featuredBody}>
                  <CategoryTag category={view.featured.category} className={styles.featuredTag} />
                  <span className={styles.featuredDate}>{view.featured.dateLabel} · {view.featured.pinned ? "Pinned" : "Latest"}</span>
                  <span className={styles.featuredTitle}>{view.featured.title}</span>
                  {view.featured.summary && <span className={styles.featuredSummary}>{view.featured.summary}</span>}
                  <span className={classNames(styles.readMore, styles.featuredReadMore)} aria-hidden>
                    Read more →
                  </span>
                </span>
              </Link>
            </Reveal>

            {view.rest.length > 0 && (
              <ul className={styles.grid}>
                {view.rest.map((item, i) => (
                  <li key={item.id}>
                    <Reveal card delay={Math.min(i, 6) * 80} className={styles.fullHeight}>
                      <AnnouncementCard item={item} />
                    </Reveal>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </>
  );
};

export default Announcements;
