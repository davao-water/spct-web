import { Table } from "antd";
import { ColumnChart, StatTile } from "../../components/report/ReportCharts";
import ReportHeader from "../../components/report/ReportHeader";
import ReportState from "../../components/report/ReportState";
import { useAttendanceReportHook } from "../../hook/report/reports.hook";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/report/report.css";
import { formatCount } from "../../utils/format.utils";

/** Reports · Attendance: the event day's check-ins. */
const AttendanceReports = () => {
  const h = useAttendanceReportHook();
  const d = h.report;

  return (
    <>
      <ReportHeader subtitle={h.subtitle} onExport={h.exportCsv} canExport={!!d} />
      <ReportState isLoading={h.isLoading} error={h.error} onRetry={h.refetch} />
      {d && (
        <>
          <div className={styles.tiles}>
            <StatTile label="Checked in" value={formatCount(d.checkedIn)} aside={`of ${formatCount(d.registered)} · ${h.checkedShare}`} />
            <StatTile label="Guests in" value={formatCount(d.guestsIn)} aside={`of ${formatCount(d.guestsRegistered)}`} />
            <StatTile label="Peak hour" value={h.peakLabel} aside={d.peak ? `${formatCount(d.peak.count)} check-ins` : undefined} />
            <StatTile label="Overrides" value={formatCount(d.overrides)} />
          </div>
          <div className={styles.grid2}>
            <section className={card} aria-label="Check-ins per hour">
              <div className={cms.cardHead}>
                <h2 className={cms.cardTitle}>Check-ins per hour</h2>
              </div>
              <ColumnChart data={h.perHour} emptyText="No one has checked in yet." />
            </section>
            <section className={`${card} ${cms.tableCard}`} aria-label="By gate">
              <div className={cms.cardHead}>
                <h2 className={cms.cardTitle}>By gate</h2>
              </div>
              <Table
                rowKey="gate"
                dataSource={h.gates}
                pagination={false}
                locale={{ emptyText: "No check-ins yet." }}
                columns={[
                  { title: "Gate", dataIndex: "gate" },
                  { title: "Check-ins", dataIndex: "count", align: "right", render: (n: number) => formatCount(n) },
                  { title: "Share", dataIndex: "share", align: "right" },
                ]}
              />
            </section>
          </div>
        </>
      )}
    </>
  );
};

export default AttendanceReports;
