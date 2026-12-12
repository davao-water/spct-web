import { Button, Skeleton } from "antd";
import { LuArrowLeft, LuLink, LuShare2 } from "react-icons/lu";
import { Link } from "react-router";
import AnnouncementCover from "../../../components/public/announcements/AnnouncementCover";
import ArticleBody from "../../../components/public/announcements/ArticleBody";
import CategoryTag from "../../../components/public/announcements/CategoryTag";
import BannerHeading from "../../../components/public/common/BannerHeading";
import Hero from "../../../components/public/common/Hero";
import { OutlineLink, Reveal } from "../../../components/public/home/Reveal";
import { useArticlePage } from "../../../hook/public/article.hook";
import { classNames } from "../../../hook/public/home.hook";
import { announcementsPath } from "../../../routes/common/main.route";
import * as styles from "../../../styles/public/announcements.css";
import { container, goldButton, outlineButton } from "../../../styles/public/public.css";

const BackLink = () => (
  <Link to={announcementsPath} className={styles.backLink}>
    <LuArrowLeft className={styles.backIcon} aria-hidden />
    Announcements
  </Link>
);

/** One announcement: hero with its title, the body, share buttons and "Keep reading". */
const Article = () => {
  const { view, isLoading, notFound, share, copyLink } = useArticlePage();

  if (!view) {
    return (
      <>
        <Hero overline="Announcement" title={notFound ? "Not found" : undefined} />
        <div className={classNames(container, styles.articleSection)}>
          {isLoading ? (
            <Skeleton active title paragraph={{ rows: 10 }} />
          ) : (
            <div className={styles.missing}>
              <p style={{ margin: 0 }}>
                {notFound
                  ? "This announcement isn’t published, or its address has changed."
                  : "We couldn’t load this announcement. Please refresh the page."}
              </p>
              <OutlineLink to={announcementsPath}>All announcements</OutlineLink>
            </div>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <Hero
        overline="Announcement"
        heading={
          <>
            <div className={styles.heroMeta}>
              <CategoryTag category={view.category} />
              <span>
                {view.dateLabel} · {view.readLabel}
              </span>
            </div>
            <h1 className={styles.heroTitle}>{view.title}</h1>
          </>
        }
        text={view.summary || undefined}
      />

      <section aria-label="Article" className={classNames(container, styles.articleSection)}>
        <BackLink />
        <div className={styles.articleGrid}>
          <article className={styles.article}>
            <Reveal card>
              <AnnouncementCover url={view.coverUrl} className={styles.articleCover} corner={[138, 70]} />
            </Reveal>
            <ArticleBody blocks={view.blocks} />
            <div className={styles.shareRow}>
              <Button className={classNames(goldButton, styles.shareButton)} onClick={share}>
                <LuShare2 aria-hidden />
                Share
              </Button>
              <Button className={classNames(outlineButton, styles.shareButton)} onClick={copyLink}>
                <LuLink aria-hidden />
                Copy link
              </Button>
            </div>
          </article>

          {view.more.length > 0 && (
            <aside className={styles.sidebar} aria-label="Keep reading">
              <BannerHeading align="start" overline="Keep reading" title="More" />
              <ul className={styles.moreList}>
                {view.more.map((item) => (
                  <li key={item.id}>
                    <Link to={item.to} className={styles.moreItem}>
                      <AnnouncementCover url={item.coverUrl} className={styles.moreCover} corner={[56, 48]} small />
                      <CategoryTag category={item.category} />
                      <span className={styles.moreTitle}>{item.title}</span>
                      <span className={styles.moreDate}>{item.dateLabel}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className={styles.sidebarFoot}>
                <OutlineLink to={announcementsPath}>All announcements</OutlineLink>
              </div>
            </aside>
          )}
        </div>
      </section>
    </>
  );
};

export default Article;
