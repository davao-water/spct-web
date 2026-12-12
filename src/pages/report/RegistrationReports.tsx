import { Table } from "antd";
import { BarList, ColumnChart, StatTile } from "../../components/report/ReportCharts";
import ReportHeader from "../../components/report/ReportHeader";
import ReportState from "../../components/report/ReportState";
import { useRegistrationReportHook } from "../../hook/report/reports.hook";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/report/report.css";
import { formatCount } from "../../utils/format.utils";

/** Reports · Registrations: by week, type and batch. */
const RegistrationReports = () => {
  const h = useRegistrationReportHook();
  const d = h.report;

  return (
    <>
      <ReportHeader
        subtitle="Registrations by week, type and batch"
        range={h.range}
        onRange={h.setRange}
        onExport={h.exportCsv}
        canExport={!!d}
      />
      <ReportState isLoading={h.isLoading} error={h.error} onRetry={h.refetch} />
      {d && (
        <>
          <div className={styles.tiles}>
            <StatTile label="Registrations" value={formatCount(d.registrations)} />
            <StatTile label="Confirmed" value={formatCount(d.confirmed)} aside={h.confirmedShare} />
            <StatTile label="Cancelled" value={formatCount(d.cancelled)} />
            <StatTile label="Duplicates resolved" value={formatCount(d.duplicatesResolved)} />
          </div>
          <div className={styles.grid2}>
            <section className={card} aria-label="New registrations per week">
              <div className={cms.cardHead}>
                <h2 className={cms.cardTitle}>New registrations per week</h2>
                <span className={cms.cardNote}>{h.rangeNote}</span>
              </div>
              <ColumnChart data={h.perWeek} emptyText="No registrations in this range." />
            </section>
            <div className={cms.stack}>
              <section className={card} aria-label="By registration type">
                <div className={cms.cardHead}>
                  <h2 className={cms.cardTitle}>By registration type</h2>
                </div>
                <BarList data={h.byType} emptyText="No registration types yet." />
              </section>
              <section className={`${card} ${cms.tableCard}`} aria-label="By batch">
                <div className={cms.cardHead}>
                  <h2 className={cms.cardTitle}>By batch</h2>
                  <span className={cms.cardNote}>{formatCount(d.byBatch.length)} batches</span>
                </div>
                <Table
                  size="small"
                  rowKey="batch"
                  dataSource={d.byBatch}
                  pagination={{ pageSize: 8, hideOnSinglePage: true, size: "small" }}
                  columns={[
                    { title: "Batch", dataIndex: "batch" },
                    { title: "Registrations", dataIndex: "count", align: "right", render: (n: number) => formatCount(n) },
                  ]}
                />
              </section>
            </div>
          </div>
        </>
      )}
    </>
  );
};

export default RegistrationReports;
