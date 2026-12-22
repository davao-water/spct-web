import type { IHomeStat, IHomeView } from "../../../hook/public/home.hook";
import { classNames, useCountdown, useSvgId } from "../../../hook/public/home.hook";
import { PUBLIC_COLORS as C } from "../../../store/common/theme.store";
import * as styles from "../../../styles/public/home.css";
import { container, onlyPhone, onlyWide } from "../../../styles/public/public.css";
import BannerHeading from "../common/BannerHeading";
import { LatticeBackground, ZigzagEdge } from "../ornaments/Ornaments";
import { BatchFlagsArt, FamilyArt, GraduatesArt } from "./illustrations/StatArt";
import { CountUp, Reveal } from "./Reveal";

/** The gold strip of orange diamonds across the top of a countdown tile. */
const TileBand = () => {
  const id = useSvgId("tile-band");
  return (
    <svg className={styles.tileBand} aria-hidden>
      <defs>
        <pattern id={id} width={12} height={5} patternUnits="userSpaceOnUse">
          <rect width={12} height={5} fill={C.gold} />
          <path d="M6 0L9 2.5L6 5L3 2.5Z" fill={C.orange} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
};

const StatArt = ({ stat, flagLabels }: { stat: IHomeStat; flagLabels: IHomeView["flagLabels"] }) => {
  if (stat.key === "registered") return <GraduatesArt className={styles.statSvg} />;
  if (stat.key === "batches") return <BatchFlagsArt className={styles.statSvgFlags} labels={flagLabels} />;
  return <FamilyArt className={styles.statSvg} />;
};

/** The four tiles; the only part that re-renders each second. */
const CountdownTiles = ({ startsAt }: { startsAt: string }) => {
  const countdown = useCountdown(startsAt);
  return (
    // The timer role sits on a wrapper: on the list itself it would orphan the tiles.
    <div role="timer" aria-live="off" aria-label="Time until the homecoming">
      <ul className={styles.tiles}>
      {countdown.map((tile) => (
        <li key={tile.label} className={classNames(styles.tile, tile.label === "SECONDS" && styles.tileSeconds)}>
          <TileBand />
          <span className={styles.tileNumber}>{tile.value}</span>
          <span className={styles.tileLabel}>{tile.label}</span>
        </li>
      ))}
      </ul>
    </div>
  );
};

type IProps = { view: IHomeView };

/** The live countdown to the event and the three headline counts. */
const HomeCountdown = ({ view }: IProps) => (
  <>
    <section aria-label="Countdown and statistics" className={styles.latticeBand}>
      <LatticeBackground />
      <div className={classNames(container, styles.countdownInner)}>
        <Reveal className={styles.headingBlock}>
          <BannerHeading overline="Counting down to" title="Homecoming" />
          <p className={styles.headingNote}>
            <span className={onlyWide}>{view.whenLong}</span>
            <span className={onlyPhone}>{view.whenShort}</span>
          </p>
        </Reveal>

        <Reveal delay={80}>
          <CountdownTiles startsAt={view.startsAt} />
        </Reveal>

        <div className={styles.stats}>
          {view.stats.map((stat, i) => (
            <Reveal key={stat.key} card delay={i * 90}>
              <div className={styles.statCard}>
                <div className={styles.statArt}>
                  <StatArt stat={stat} flagLabels={view.flagLabels} />
                </div>
                <div className={styles.statText}>
                  <CountUp value={stat.value} className={styles.statNumber} />
                  <span className={styles.statLabel}>{stat.label}</span>
                  <span className={styles.statSub}>{stat.sub}</span>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
    <ZigzagEdge height={16} pointing="down" />
  </>
);

export default HomeCountdown;
