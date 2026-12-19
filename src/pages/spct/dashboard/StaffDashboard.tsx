import { Alert, Button, Skeleton } from "antd";
import PageHeader from "../../../components/common/page/PageHeader";
import { useStaffDashboardHook } from "../../../hook/spct/staff.dashboard.hook";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as stat from "../../../styles/dashboard/dashboard.css";
import * as styles from "../../../styles/spct/staff.css";
import { formatCount } from "../../../utils/format.utils";

/** Dashboard: who has registered and who has arrived. Counts only, no names. */
const StaffDashboard = () => {
  const h = useStaffDashboardHook();
  const d = h.data;
  const value = (n: number | undefined) => (n == null ? "—" : formatCount(n));

  return (
    <>
      <PageHeader
        subtitle="Homecoming 2027 · updates every few seconds"
        actions={
          <span className={stat.synced}>
            <span className={stat.liveDot} aria-hidden />
            Live
          </span>
        }
      />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.error}
          action={<Button size="small" onClick={h.refetch}>Try again</Button>}
        />
      )}

      <div className={styles.tiles}>
        <section className={`${card} ${stat.stat}`}>
          <h2 className={stat.statTitle}>Registered people</h2>
          <span className={stat.statValue}>{value(d?.active)}</span>
          <span className={stat.statFoot}>Active registrations</span>
        </section>
        <section className={`${card} ${stat.stat}`}>
          <h2 className={stat.statTitle}>Groups</h2>
          <span className={stat.statValue}>{value(d?.groups)}</span>
          <span className={stat.statFoot}>Each with one contact</span>
        </section>
        <section className={`${card} ${stat.stat}`}>
          <h2 className={stat.statTitle}>Checked in</h2>
          <span className={stat.statValue}>
            {value(d?.present)} {d && <span className={stat.statUnit}>{h.presentShare} of active</span>}
          </span>
          <span className={stat.meter} aria-hidden>
            <span className={stat.meterFill} style={{ width: d ? h.presentShare : 0 }} />
          </span>
        </section>
        <section className={`${card} ${stat.stat}`}>
          <h2 className={stat.statTitle}>Waiting for review</h2>
          <span className={stat.statValue}>{value(d?.review)}</span>
          <span className={stat.statFoot}>{d ? `${formatCount(d.duplicates)} possible duplicate pairs` : ""}</span>
        </section>
        <section className={`${card} ${stat.stat}`}>
          <h2 className={stat.statTitle}>Cancelled</h2>
          <span className={stat.statValue}>{value(d?.cancelled)}</span>
        </section>
      </div>

      {d?.merch && (
        <>
          <h2 className={styles.drawerSection}>Merchandise</h2>
          <div className={styles.tiles}>
            {h.merchTiles.map((t) => (
              <section key={t.title} className={`${card} ${stat.stat}`}>
                <h3 className={stat.statTitle}>{t.title}</h3>
                <span className={stat.statValue}>{formatCount(t.value)}</span>
                <span className={stat.statFoot}>{t.foot}</span>
              </section>
            ))}
          </div>
        </>
      )}

      <section className={card} aria-labelledby="by-source">
        <div className={cms.cardHead}>
          <h2 id="by-source" className={cms.cardTitle}>Registrations by source</h2>
          <span className={cms.cardNote}>Active people, by how they were registered</span>
        </div>
        {h.isLoading ? (
          <div className={cms.cardBody}>
            <Skeleton active paragraph={{ rows: 2 }} title={false} />
          </div>
        ) : (
          <ul className={styles.sourceList}>
            {h.sources.map((s) => (
              <li key={s.source} className={styles.sourceRow}>
                <span>{s.label}</span>
                <span className={styles.sourceTrack} aria-hidden>
                  <span className={styles.sourceFill} style={{ width: s.width }} />
                </span>
                <span className={styles.sourceCount}>{formatCount(s.count)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
};

export default StaffDashboard;
