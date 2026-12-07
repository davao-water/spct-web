import type { ReactNode } from "react";
import { Skeleton } from "antd";
import type { IDashboardSummaryResponse } from "../../models/data/dashboard/dashboard.response";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/dashboard/dashboard.css";
import {
  formatCount,
  formatPercent,
  formatPeso,
  formatPesoShort,
} from "../../utils/format.utils";
import Sparkline from "./Sparkline";

type IProps = {
  summary?: IDashboardSummaryResponse;
  /** Only a live event shows the LIVE mark on the gate card. */
  isLive: boolean;
};

const Stat = ({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) => (
  <section className={`${card} ${styles.stat}`}>
    <div className={styles.statHead}>
      <h2 className={styles.statTitle}>{title}</h2>
      {aside}
    </div>
    {children}
  </section>
);

/** The dashboard's four headline figures. */
const StatCards = ({ summary, isLive }: IProps) => {
  if (!summary) {
    return (
      <div className={styles.stats}>
        {[0, 1, 2, 3].map((i) => (
          <section key={i} className={`${card} ${styles.stat}`}>
            <Skeleton active paragraph={{ rows: 2 }} title={false} />
          </section>
        ))}
      </div>
    );
  }

  const { registrations, payments, revenue, checkIn } = summary;
  const filled = registrations.capacity
    ? Math.min(100, (registrations.total / registrations.capacity) * 100)
    : 0;
  // "Gate A 509 · B 301 · Desk 32": the word "Gate" once, then just letters.
  const gates = checkIn.byGate
    .map(({ gate, count }, i) => `${i === 0 ? gate : gate.replace(/^Gate /, "")} ${formatCount(count)}`)
    .join(" · ");

  return (
    <div className={styles.stats}>
      <Stat title="Total registrations">
        <div className={styles.statValueRow}>
          <strong className={styles.statValue}>{formatCount(registrations.total)}</strong>
        </div>
        <div className={styles.statFoot}>
          <div className={styles.statFootRow}>
            <span>
              {formatPercent(registrations.total, registrations.capacity, 0)} of{" "}
              {formatCount(registrations.capacity)} capacity
            </span>
            <span>+{formatCount(registrations.thisWeek)} this week</span>
          </div>
          <span
            className={styles.meter}
            role="meter"
            aria-label="Capacity filled"
            aria-valuemin={0}
            aria-valuemax={registrations.capacity}
            aria-valuenow={registrations.total}
          >
            <span className={styles.meterFill} style={{ width: `${filled}%` }} />
          </span>
        </div>
      </Stat>

      <Stat title="Payment status">
        <div className={styles.statValueRow}>
          <strong className={styles.statValue}>
            {formatPercent(payments.confirmed, payments.confirmed + payments.pending)}
          </strong>
          <span className={styles.statAside}>confirmed</span>
        </div>
        <div className={styles.statFoot}>
          <div className={styles.split} aria-hidden>
            <span className={styles.splitConfirmed} style={{ flex: payments.confirmed }} />
            <span className={styles.splitPending} style={{ flex: payments.pending }} />
          </div>
          <div className={styles.legend}>
            <span className={styles.legendItem}>
              <span className={`${styles.legendSwatch} ${styles.splitConfirmed}`} aria-hidden />
              {formatCount(payments.confirmed)} confirmed
            </span>
            <span className={styles.legendItem}>
              <span className={`${styles.legendSwatch} ${styles.splitPending}`} aria-hidden />
              {formatCount(payments.pending)} pending
            </span>
          </div>
        </div>
      </Stat>

      <Stat
        title="Total revenue collected"
        aside={
          revenue.today > 0 && (
            <span className={styles.deltaChip}>+{formatPesoShort(revenue.today)} today</span>
          )
        }
      >
        <div className={styles.statValueRow}>
          <strong className={styles.statValue}>{formatPeso(revenue.collected)}</strong>
        </div>
        <div className={styles.statFoot}>
          <span className={styles.awaiting}>{formatPeso(revenue.awaitingAmount)}</span> awaiting
          verification · {formatCount(revenue.awaitingProofs)} proofs
        </div>
      </Stat>

      <Stat
        title="Live gate check-in velocity"
        aside={
          isLive && (
            <span className={styles.live}>
              <span className={styles.liveDot} aria-hidden />
              LIVE
            </span>
          )
        }
      >
        <div className={styles.statValueRow}>
          <strong className={styles.statValue}>
            {checkIn.perMinute}
            <span className={styles.statUnit}> /min</span>
          </strong>
          <Sparkline
            values={checkIn.lastHour}
            stepMinutes={4}
            label={`Check-ins per minute over the last hour, now ${checkIn.perMinute} per minute`}
          />
        </div>
        <div className={styles.statFoot}>
          {formatCount(checkIn.total)} in{gates && ` · ${gates}`}
        </div>
      </Stat>
    </div>
  );
};

export default StatCards;
