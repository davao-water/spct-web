import { Table } from "antd";
import { BarList, StatTile } from "../../components/report/ReportCharts";
import ReportHeader from "../../components/report/ReportHeader";
import ReportState from "../../components/report/ReportState";
import { usePaymentReportHook } from "../../hook/report/reports.hook";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/report/report.css";
import { formatCount, formatPeso } from "../../utils/format.utils";

/** Reports · Payments: what was collected, by method and by status. */
const PaymentReports = () => {
  const h = usePaymentReportHook();
  const d = h.report;

  return (
    <>
      <ReportHeader
        subtitle="Verified payments only, unless stated"
        range={h.range}
        onRange={h.setRange}
        onExport={h.exportCsv}
        canExport={!!d}
      />
      <ReportState isLoading={h.isLoading} error={h.error} onRetry={h.refetch} />
      {d && (
        <>
          <div className={styles.tiles}>
            <StatTile label="Collected" value={formatPeso(d.collected)} aside="verified" />
            <StatTile label="Pending verification" value={formatCount(d.pending.count)} aside={`${formatPeso(d.pending.declared)} declared`} />
            <StatTile label="Rejected" value={formatCount(d.rejected)} aside="resubmission requested" />
            <StatTile label="Average per registration" value={formatPeso(d.averagePerRegistration)} />
          </div>
          <div className={styles.grid2}>
            <section className={card} aria-label="By method">
              <div className={cms.cardHead}>
                <h2 className={cms.cardTitle}>By method</h2>
                <span className={cms.cardNote}>Verified · {h.rangeNote}</span>
              </div>
              <BarList data={h.byMethod} emptyText="No verified payments in this range." />
            </section>
            <section className={`${card} ${cms.tableCard}`} aria-label="By status">
              <div className={cms.cardHead}>
                <h2 className={cms.cardTitle}>By status</h2>
              </div>
              <Table
                rowKey="status"
                dataSource={d.byStatus}
                pagination={false}
                locale={{ emptyText: "No payments in this range." }}
                columns={[
                  { title: "Status", dataIndex: "label" },
                  { title: "Count", dataIndex: "count", align: "right", render: (n: number) => formatCount(n) },
                  { title: "Amount", dataIndex: "amount", align: "right", render: (n: number) => formatPeso(n) },
                ]}
              />
            </section>
          </div>
        </>
      )}
    </>
  );
};

export default PaymentReports;
