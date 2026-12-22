import { Alert, Skeleton } from "antd";
import type { IReportCard, IReportChart } from "../../../models/data/spct/spct.reports.response";
import { card as surface } from "../../../styles/common/surface.css";
import * as stat from "../../../styles/dashboard/dashboard.css";
import * as merch from "../../../styles/spct/merch.css";
import * as styles from "../../../styles/spct/reports.css";
import { formatCentavos, formatCount } from "../../../utils/format.utils";

type IProps = {
  cards: IReportCard[];
  charts: IReportChart[];
  loading: boolean;
  error?: string;
  onCard: (card: IReportCard) => void;
  onBar: (chart: IReportChart, key: string) => void;
};

const cardValue = (c: IReportCard) => (c.type === "money" ? formatCentavos(c.value) : formatCount(c.value));

/** One series per list, so one hue and no legend; each bar names its count and opens the rows behind it. */
const BarList = ({ chart, onBar }: { chart: IReportChart; onBar: IProps["onBar"] }) => {
  const max = Math.max(1, ...chart.items.map((i) => i.value));
  return (
    <section className={`${surface} ${styles.chart}`} aria-label={chart.title}>
      <h3 className={styles.chartTitle}>{chart.title}</h3>
      {chart.items.length === 0 ? (
        <p className={styles.chartEmpty}>Nothing in this period.</p>
      ) : (
        <ul className={styles.bars}>
          {chart.items.map((item) => (
            <li key={item.key}>
              <button
                type="button"
                className={styles.bar}
                title={`${item.label}: ${formatCount(item.value)}`}
                onClick={() => onBar(chart, item.key)}
              >
                {/* Named by what it shows (label, then count), plus where it leads. */}
                <span className={styles.barLabel}>{item.label}</span>{" "}
                <span className={styles.barTrack} aria-hidden>
                  {item.value > 0 && <span className={styles.barFill} style={{ width: `${(100 * item.value) / max}%` }} />}
                </span>
                <span className={styles.barValue}>{formatCount(item.value)}</span>
                <span className={stat.visuallyHidden}>, open these records</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

/** The area's cards (each a shortcut to the report it counts) and, for the executive summary, its bar lists. */
const ReportSummary = ({ cards, charts, loading, error, onCard, onBar }: IProps) => {
  if (error) return <Alert type="warning" showIcon style={{ marginBottom: 16 }} message={error} />;
  if (loading)
    return (
      <div className={styles.cards}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${surface} ${stat.stat}`}>
            <Skeleton active title={false} paragraph={{ rows: 2 }} />
          </div>
        ))}
      </div>
    );
  return (
    <>
      {cards.length > 0 && (
        <div className={styles.cards}>
          {cards.map((c) => (
            <button key={`${c.label}-${c.report}`} type="button" className={merch.metricLink} onClick={() => onCard(c)}>
              <span className={stat.statTitle}>{c.label}</span>
              <span className={styles.cardValue}>{cardValue(c)}</span>
              <span className={stat.statFoot}>{c.hint}</span>
            </button>
          ))}
        </div>
      )}
      {charts.length > 0 && (
        <div className={styles.charts}>
          {charts.map((c) => (
            <BarList key={c.title} chart={c} onBar={onBar} />
          ))}
        </div>
      )}
    </>
  );
};

export default ReportSummary;
