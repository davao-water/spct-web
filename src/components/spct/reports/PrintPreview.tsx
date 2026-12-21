import { Alert, Button, Modal, Skeleton } from "antd";
import type { CSSProperties } from "react";
import { LuPrinter } from "react-icons/lu";
import type { IReportCard, IReportColumn, IReportRow } from "../../../models/data/spct/spct.reports.response";
import * as styles from "../../../styles/spct/reports.css";
import { formatCentavos, formatCount } from "../../../utils/format.utils";
import { columnType, formatReportCell, formatReportMoney, isNumericColumn } from "../../../utils/spct.reports.utils";

type IProps = {
  open: boolean;
  title: string;
  eventTitle?: string;
  filterText: string;
  generated: string;
  operator?: string;
  note?: string;
  cards: IReportCard[];
  columns: IReportColumn[];
  rows: IReportRow[];
  total: number;
  totals: Record<string, number>;
  zone?: string;
  limited: boolean;
  limit: number;
  loading: boolean;
  error?: string;
  portalVars: CSSProperties;
  onPrint: () => void;
  onClose: () => void;
};

/** The report as it prints: title, filters, when and by whom, then every row (up to the limit) and the totals. */
const PrintPreview = (p: IProps) => (
  <Modal
    open={p.open}
    title="Print preview"
    width={1100}
    rootClassName={styles.printRoot}
    styles={{ content: p.portalVars }}
    onCancel={p.onClose}
    footer={[
      <Button key="close" onClick={p.onClose}>
        Close
      </Button>,
      <Button key="print" type="primary" icon={<LuPrinter aria-hidden />} disabled={p.loading || !!p.error} onClick={p.onPrint}>
        Print
      </Button>,
    ]}
  >
    {p.error ? (
      <Alert type="error" showIcon message={p.error} />
    ) : (
      <div className={styles.sheet}>
        <header className={styles.sheetHead}>
          <div className={styles.sheetKicker}>SPCT · {p.eventTitle ?? "Alumni Homecoming"}</div>
          <h2 className={styles.sheetTitle}>{p.title}</h2>
          <p className={styles.sheetLine}>{p.filterText}</p>
          <p className={styles.sheetLine}>
            Generated {p.generated}
            {p.operator ? ` by ${p.operator}` : ""}
            {!p.loading && ` · ${formatCount(p.total)} ${p.total === 1 ? "row" : "rows"}`}
          </p>
          {p.note && <p className={styles.sheetLine}>{p.note}</p>}
        </header>

        {p.cards.length > 0 && (
          <p className={styles.sheetCards}>
            {p.cards.map((c) => (
              <span key={`${c.label}-${c.report}`}>
                {c.label}: <b>{c.type === "money" ? formatCentavos(c.value) : formatCount(c.value)}</b>
              </span>
            ))}
          </p>
        )}

        {p.limited && (
          <Alert
            className={styles.screenOnly}
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message={`Only the first ${formatCount(p.limit)} of ${formatCount(p.total)} rows are in the printout. Export the CSV for every row.`}
          />
        )}

        {p.loading ? (
          <Skeleton active title={false} paragraph={{ rows: 8 }} />
        ) : (
          <table className={styles.sheetTable}>
            <thead>
              <tr>
                {p.columns.map((c) => (
                  <th key={c.key} className={isNumericColumn(columnType(c.key, c.type)) ? styles.sheetNum : undefined}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {p.rows.map((row) => (
                <tr key={row.id}>
                  {p.columns.map((c) => {
                    const type = columnType(c.key, c.type);
                    return (
                      <td key={c.key} className={isNumericColumn(type) ? styles.sheetNum : undefined}>
                        {formatReportCell(row[c.key], type, p.zone)}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {p.rows.length === 0 && (
                <tr>
                  <td colSpan={p.columns.length || 1}>Nothing to report for these filters.</td>
                </tr>
              )}
            </tbody>
            {Object.keys(p.totals).length > 0 && p.rows.length > 0 && (
              <tfoot>
                <tr className={styles.sheetTotal}>
                  {p.columns.map((c, i) => (
                    <td key={c.key} className={c.key in p.totals ? styles.sheetNum : undefined}>
                      {i === 0 ? "Total" : c.key in p.totals ? formatReportMoney(p.totals[c.key]) : ""}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        )}
      </div>
    )}
  </Modal>
);

export default PrintPreview;
