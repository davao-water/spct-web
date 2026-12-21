import { Link } from "react-router";
import type { IHomeView } from "../../../hook/public/home.hook";
import { classNames } from "../../../hook/public/home.hook";
import { batchesPath, programPath } from "../../../routes/common/main.route";
import * as styles from "../../../styles/public/home.css";
import { container } from "../../../styles/public/public.css";
import BannerHeading from "../common/BannerHeading";
import { CrownIcon } from "./illustrations/CtaArt";
import { CountUp, OutlineLink, Reveal } from "./Reveal";

type IProps = { view: IHomeView };

/** The top-three batches podium (ranks 2-1-3) and the evening's program timeline. */
const HomeBatchesProgram = ({ view }: IProps) => (
  <div className={classNames(container, styles.stack)}>
    {view.show.podium && (
      <Reveal card>
        <section aria-label="Top batches" className={styles.batchesCard}>
          <BannerHeading overline="The batches" title="Top 3" />
          <ol className={styles.podium}>
            {view.podium.map((place) => (
              <li key={place.rank} className={styles.podiumPlace}>
                <Link
                  to={batchesPath}
                  className={styles.podiumItem}
                  aria-label={`Rank ${place.rank}, Batch ${place.batch}, ${place.alumni} alumni`}
                >
                  {place.rank === 1 && <CrownIcon className={styles.podiumCrown} />}
                  <span className={styles.podiumOverline}>BATCH</span>
                  <span className={classNames(styles.podiumBatch, place.rank === 1 && styles.podiumBatchFirst)}>{place.batch}</span>
                  <span className={styles.podiumCount}>
                    <strong>
                      <CountUp value={place.alumni} />
                    </strong>{" "}
                    alumni
                  </span>
                  <span className={classNames(styles.podiumBar, styles.podiumBarRank[place.rank])}>{place.rank}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      </Reveal>
    )}

    {view.show.program && (
      <Reveal card>
        <section aria-label="Program" className={styles.programCard}>
          <BannerHeading overline="The evening" title="Program" />
          <ol className={styles.timeline}>
            {view.program.map((item, i) => (
              <li key={`${item.time}-${item.title}`} className={styles.timelineItem}>
                <span className={styles.timelineTime}>{item.time}</span>
                <span className={styles.timelineRail} aria-hidden>
                  <span
                    className={classNames(
                      styles.timelineLine,
                      i === 0 && styles.timelineLineFirst,
                      i === view.program.length - 1 && styles.timelineLineLast,
                    )}
                  />
                  <span className={classNames(styles.timelineDot, i === 0 && styles.timelineDotFirst)} />
                </span>
                <span className={styles.timelineBody}>
                  <span className={styles.timelineTitle}>{item.title}</span>
                  <span className={styles.timelinePlace}>{item.place}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className={styles.linkRow}>
            <OutlineLink to={programPath}>View full program</OutlineLink>
            <OutlineLink to={batchesPath}>All batches</OutlineLink>
          </div>
        </section>
      </Reveal>
    )}
  </div>
);

export default HomeBatchesProgram;
