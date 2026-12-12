import { Skeleton } from "antd";
import { LuSearch, LuShare2 } from "react-icons/lu";
import Hero from "../../../components/public/common/Hero";
import Panel, { PanelHeading } from "../../../components/public/common/Panel";
import { CountUp, Reveal } from "../../../components/public/home/Reveal";
import { WovenCorner } from "../../../components/public/ornaments/Ornaments";
import type { IBatchRowView } from "../../../hook/public/batches.hook";
import { useBatchesPage } from "../../../hook/public/batches.hook";
import { classNames } from "../../../hook/public/home.hook";
import { srOnly } from "../../../styles/public/home.css";
import * as styles from "../../../styles/public/batches.css";
import { container, goldButton, onlyPhone, onlyWide, outlineButton } from "../../../styles/public/public.css";

const CrownIcon = () => (
  <svg className={styles.crown} viewBox="0 0 22 16" aria-hidden>
    <path d="M2 14L4 4l5 5 2-7 2 7 5-5 2 10z" fill="#C9962B" />
  </svg>
);

/** One step of the podium: the year, its count, and the block with its rank. */
const PodiumStep = ({ row }: { row: IBatchRowView }) => {
  const first = row.rank === 1;
  return (
    <div
      className={styles.step}
      aria-label={`Rank ${row.rank}, Batch ${row.batch}, ${row.registered} ${row.registered === 1 ? "alumnus" : "alumni"}`}
      role="group"
    >
      {first && <CrownIcon />}
      <span className={styles.stepLabel} aria-hidden>
        BATCH
      </span>
      <span className={classNames(styles.stepYear, first && styles.stepYearFirst)} aria-hidden>
        {row.batch}
      </span>
      <span className={styles.stepCount} aria-hidden>
        <CountUp value={row.registered} className={styles.stepCountValue} /> alumni
      </span>
      <span className={classNames(styles.block, styles.blockRank[row.rank as 1 | 2 | 3])} aria-hidden>
        {row.rank}
      </span>
    </div>
  );
};

/** A leaderboard row; on phones the bar tucks under the year. */
const RankRow = ({ row }: { row: IBatchRowView }) => (
  <li className={styles.row}>
    <span className={classNames(styles.rank, row.medal && styles.rankMedal[row.medal])} aria-label={`Rank ${row.rank}`}>
      {row.rank}
    </span>
    <span className={styles.batch}>Batch {row.batch}</span>
    <span className={styles.bar} aria-hidden>
      <span className={classNames(styles.barFill, row.medal && styles.barMedal[row.medal])} style={{ width: row.width }} />
    </span>
    <span className={styles.registered}>
      {row.registered}
      <span className={srOnly}> registered</span>
    </span>
    <span className={styles.confirmed}>{row.confirmed} confirmed</span>
  </li>
);

/** Who's coming, by batch: the top three, a search by year and the full leaderboard. Counts only. */
const Batches = () => {
  const { view, isLoading, query, setQuery, clearQuery, rows, canShowAll, showAll, invite } = useBatchesPage();

  return (
    <>
      <Hero overline={view?.overline} title="Batches" />

      <div className={classNames(container, styles.top)}>
        <Panel
          overline="The batches"
          title="Top 3"
          align="center"
          cream
          className={styles.podiumCard}
          wrapperClassName={styles.podiumArea}
        >
          {view && view.podium.length > 0 ? (
            <div className={styles.podium}>
              {view.podium.map((row) => (
                <PodiumStep key={row.batch} row={row} />
              ))}
            </div>
          ) : isLoading ? (
            <Skeleton active paragraph={{ rows: 4 }} />
          ) : (
            <p className={styles.podiumEmpty}>No registrations yet. Be the first from your batch.</p>
          )}
        </Panel>

        <div className={styles.side}>
          <Panel overline="Find your batch" title="Find your batch" headless className={styles.searchCard}>
            {/* Phones show the field alone; its aria-label names it there. */}
            <label className={classNames(styles.searchLabel, onlyWide)} htmlFor="batch-search">
              Find your batch
            </label>
            <span className={styles.search}>
              <LuSearch className={styles.searchIcon} aria-hidden />
              <input
                id="batch-search"
                className={styles.searchInput}
                type="search"
                inputMode="numeric"
                placeholder="Search batch year"
                aria-label="Search batch year"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </span>
          </Panel>

          <Reveal card className={styles.fill}>
            <section aria-label="Invite your batchmates" className={styles.invite}>
              <span className={classNames(styles.cornerLayer, onlyWide)} aria-hidden>
                <WovenCorner size={112} corner="top-right" />
              </span>
              <span className={classNames(styles.cornerLayer, onlyPhone)} aria-hidden>
                <WovenCorner size={80} corner="top-right" />
              </span>
              <h2 className={styles.inviteTitle}>Is your batch here?</h2>
              <p className={styles.inviteText}>Bring them home.</p>
              <button type="button" className={classNames(goldButton, styles.inviteButton)} onClick={invite}>
                <LuShare2 className={styles.inviteIcon} aria-hidden />
                INVITE YOUR BATCHMATES
              </button>
            </section>
          </Reveal>
        </div>
      </div>

      <div className={classNames(container, styles.leaderboard)}>
        <Panel overline="All batches" title="Leaderboard" headless>
          <PanelHeading overline="All batches" title="Leaderboard" />
          {!view ? (
            isLoading ? (
              <Skeleton active paragraph={{ rows: 8 }} />
            ) : (
              <p className={styles.emptyText}>We couldn’t load the batches. Please refresh the page.</p>
            )
          ) : rows.length > 0 ? (
            <>
              <div className={styles.tableHead} aria-hidden>
                <span>RANK</span>
                <span>BATCH</span>
                <span>SHARE OF TOP BATCH</span>
                <span className={styles.right}>REGISTERED</span>
                <span className={styles.right}>CONFIRMED</span>
              </div>
              <ol aria-label="Batch ranking" className={styles.rows}>
                {rows.map((row) => (
                  <RankRow key={row.batch} row={row} />
                ))}
              </ol>
              {canShowAll && (
                <button type="button" className={classNames(outlineButton, styles.more)} onClick={showAll}>
                  Show all {view.rows.length} batches
                </button>
              )}
            </>
          ) : query.replace(/\D/g, "") ? (
            <div role="status" className={styles.empty}>
              <span className={styles.emptyIcon} aria-hidden>
                <LuSearch />
              </span>
              <div className={styles.emptyTitle}>No batch matches “{query}”</div>
              <div className={styles.emptyText}>Try a 4-digit year, like 2002.</div>
              <button type="button" className={classNames(outlineButton, styles.more)} onClick={clearQuery}>
                Clear search
              </button>
            </div>
          ) : (
            <p className={styles.emptyText}>No registrations yet. Be the first from your batch.</p>
          )}
          <p className={styles.note}>Counts only. Names are never listed here.</p>
        </Panel>
      </div>
    </>
  );
};

export default Batches;
