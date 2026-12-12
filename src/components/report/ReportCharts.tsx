import type { ReactNode } from "react";
import { Tooltip } from "antd";
import * as styles from "../../styles/report/report.css";
import { card } from "../../styles/common/surface.css";

export interface IBarDatum {
  key: string;
  label: string;
  value: number;
  /** As shown; defaults to the number. */
  display?: string;
  /** The hover line, e.g. "Week of 1 Aug · 96 registrations". */
  tip?: string;
}

interface ITileProps {
  label: string;
  value: ReactNode;
  aside?: ReactNode;
}

/** A headline figure: label, big number, and what it is out of. */
export const StatTile = ({ label, value, aside }: ITileProps) => (
  <div className={`${card} ${styles.tile}`}>
    <div className={styles.tileLabel}>{label}</div>
    <div className={styles.tileValue}>
      {value}
      {aside && <span className={styles.tileAside}>{aside}</span>}
    </div>
  </div>
);

const peakOf = (data: IBarDatum[]) => Math.max(1, ...data.map((d) => d.value));

/** One series over time (weeks, hours): no legend, the card title names it. */
export const ColumnChart = ({ data, emptyText }: { data: IBarDatum[]; emptyText: string }) => {
  if (!data.length) return <p className={styles.empty}>{emptyText}</p>;
  const peak = peakOf(data);
  return (
    <figure style={{ margin: 0 }}>
      <div className={styles.columns}>
        {data.map((d) => (
          <Tooltip key={d.key} title={d.tip ?? `${d.label} · ${d.display ?? d.value}`}>
            <div className={styles.column}>
              <span className={styles.columnValue}>{d.display ?? d.value}</span>
              <span className={styles.columnBar} style={{ height: `${(d.value / peak) * 82}%` }} />
            </div>
          </Tooltip>
        ))}
      </div>
      <div className={styles.axis} aria-hidden>
        {data.map((d) => (
          <span key={d.key} className={styles.axisLabel}>
            {d.label}
          </span>
        ))}
      </div>
    </figure>
  );
};

/** Parts of a whole by category, longest first as given. */
export const BarList = ({ data, emptyText }: { data: IBarDatum[]; emptyText: string }) => {
  if (!data.length) return <p className={styles.empty}>{emptyText}</p>;
  const peak = peakOf(data);
  return (
    <div className={styles.bars}>
      {data.map((d) => (
        <Tooltip key={d.key} title={d.tip ?? `${d.label} · ${d.display ?? d.value}`} placement="topLeft">
          <div className={styles.barRow}>
            <span>{d.label}</span>
            <span className={styles.barTrack}>
              <span className={styles.barFill} style={{ display: "block", width: `${(d.value / peak) * 100}%` }} />
            </span>
            <span className={styles.barValue}>{d.display ?? d.value}</span>
          </div>
        </Tooltip>
      ))}
    </div>
  );
};
