import { Avatar, Table } from "antd";
import StatusPill, { type IStatusTone } from "../../components/common/status/StatusPill";
import { StatTile } from "../../components/report/ReportCharts";
import ReportHeader from "../../components/report/ReportHeader";
import ReportState from "../../components/report/ReportState";
import { useRaffleReportHook } from "../../hook/report/reports.hook";
import type { IDrawStatus, IRaffleReportRow } from "../../models/data/report/report.response";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/report/report.css";
import { formatClock, formatCount } from "../../utils/format.utils";

const STATUS: Record<IDrawStatus, { label: string; tone: IStatusTone }> = {
  awaiting: { label: "Awaiting", tone: "warning" },
  confirmed: { label: "Confirmed", tone: "success" },
  redrawn: { label: "Redrawn", tone: "error" },
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

/** Reports · Raffle: every draw, with its pool and operator, for audit. */
const RaffleReports = () => {
  const h = useRaffleReportHook();
  const d = h.report;

  return (
    <>
      <ReportHeader subtitle="Draw history with operator and pool size, for audit" onExport={h.exportCsv} canExport={!!d} />
      <ReportState isLoading={h.isLoading} error={h.error} onRetry={h.refetch} />
      {d && (
        <>
          <div className={styles.tiles}>
            <StatTile label="Draws" value={formatCount(d.draws)} aside={`of ${formatCount(d.prizes)}`} />
            <StatTile label="Confirmed" value={formatCount(d.confirmed)} aside="winners" />
            <StatTile label="Redrawn" value={formatCount(d.redrawn)} />
            <StatTile label="Operator" value={<span style={{ fontSize: 20 }}>{d.operatorName ?? "—"}</span>} />
          </div>
          <section className={`${card} ${cms.tableCard}`} aria-label="Draw history">
            <Table<IRaffleReportRow>
              rowKey={(row) => `${row.drawNo}-${row.drawnAt}`}
              dataSource={d.rows}
              pagination={{ pageSize: 20, hideOnSinglePage: true }}
              scroll={{ x: 960 }}
              locale={{ emptyText: "No draws yet." }}
              columns={[
                { title: "Draw", dataIndex: "drawNo", width: 70 },
                { title: "Prize", dataIndex: "prize" },
                {
                  title: "Winner",
                  dataIndex: "winner",
                  render: (name: string) => (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <Avatar size={26} style={{ fontSize: 11 }}>{initials(name)}</Avatar>
                      {name}
                    </span>
                  ),
                },
                { title: "Batch", dataIndex: "batch", width: 80, render: (b?: number) => b ?? "—" },
                { title: "Time", dataIndex: "drawnAt", width: 100, render: (t: string) => formatClock(t) },
                { title: "Pool", dataIndex: "pool", width: 80, align: "right", render: (n: number) => formatCount(n) },
                {
                  title: "Status",
                  dataIndex: "status",
                  width: 130,
                  render: (s: IDrawStatus) => <StatusPill tone={STATUS[s].tone}>{STATUS[s].label}</StatusPill>,
                },
                { title: "Redraw reason", dataIndex: "redrawReason", render: (r?: string) => r ?? <span className={cms.muted}>—</span> },
              ]}
            />
          </section>
        </>
      )}
    </>
  );
};

export default RaffleReports;
