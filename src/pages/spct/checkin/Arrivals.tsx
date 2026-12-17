import { Alert, Button, Select, Table, Tooltip } from "antd";
import { LuUndo2 } from "react-icons/lu";
import PageHeader from "../../../components/common/page/PageHeader";
import StatusPill from "../../../components/common/status/StatusPill";
import ReasonModal from "../../../components/registrant/ReasonModal";
import { useArrivalsHook } from "../../../hook/spct/arrivals.hook";
import type { IArrivalRow } from "../../../models/data/spct/spct.staff.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as dash from "../../../styles/dashboard/dashboard.css";
import * as styles from "../../../styles/spct/staff.css";
import { formatClock, formatCount } from "../../../utils/format.utils";
import { formatDateTime, methodLabel } from "../../../utils/spct.format.utils";

/** Check-in · Arrivals: who came in, where, how and admitted by whom. Undone arrivals stay, marked. */
const Arrivals = () => {
  const h = useArrivalsHook();

  return (
    <>
      <PageHeader subtitle="The latest 20 arrivals, newest first · updates every few seconds" />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.error}
          action={<Button size="small" onClick={h.refetch}>Try again</Button>}
        />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-label="Arrivals">
        <div className={cms.toolbar}>
          <Select
            allowClear
            placeholder="Station: All"
            aria-label="Station"
            value={h.stationId}
            onChange={h.setStationId}
            options={h.stationOptions}
            style={{ width: 220 }}
          />
          <span className={cms.spacer} />
          <span className={cms.cardNote}>
            {formatCount(h.total)} {h.total === 1 ? "arrival" : "arrivals"} recorded
          </span>
        </div>
        <Table<IArrivalRow>
          rowKey="id"
          loading={h.isLoading}
          dataSource={h.rows}
          pagination={false}
          scroll={{ x: 860 }}
          locale={{ emptyText: h.stationId ? "No arrivals at this station yet." : "No one has checked in yet." }}
          columns={[
            {
              title: "Time",
              key: "time",
              width: 110,
              render: (_, r) => (
                <span className={r.voidedAt ? styles.voided : undefined} title={formatDateTime(r.arrivedAt)}>
                  {formatClock(r.arrivedAt)}
                </span>
              ),
            },
            {
              title: "Name",
              key: "name",
              render: (_, r) => (
                <>
                  <span className={r.voidedAt ? styles.voided : cms.strong}>{r.name}</span>
                  <span className={cms.sub}>Batch {r.batch}</span>
                </>
              ),
            },
            { title: "Station", dataIndex: "station", width: 160 },
            { title: "Method", key: "method", width: 130, render: (_, r) => methodLabel(r.method) },
            { title: "By", dataIndex: "by", width: 160 },
            {
              title: "Status",
              key: "status",
              width: 220,
              render: (_, r) =>
                r.voidedAt ? (
                  <>
                    <StatusPill tone="neutral">Undone</StatusPill>
                    {r.reason && <span className={cms.sub}>“{r.reason}”</span>}
                  </>
                ) : (
                  <StatusPill tone="solidSuccess">Checked in</StatusPill>
                ),
            },
            ...(h.canUndo
              ? [
                  {
                    title: <span className={dash.visuallyHidden}>Actions</span>,
                    key: "actions",
                    width: 64,
                    render: (_: unknown, r: IArrivalRow) =>
                      !r.voidedAt && (
                        <Tooltip title="Undo check-in">
                          <Button
                            type="text"
                            icon={<LuUndo2 />}
                            aria-label={`Undo check-in for ${r.name}`}
                            onClick={() => h.openUndo(r)}
                          />
                        </Tooltip>
                      ),
                  },
                ]
              : []),
          ]}
        />
      </section>

      <ReasonModal
        open={!!h.undoing}
        title="Undo check-in"
        description={
          h.undoing
            ? `${h.undoing.name}'s arrival at ${formatClock(h.undoing.arrivedAt)} stays on record, marked undone with your reason. They can be checked in again.`
            : undefined
        }
        label="Reason"
        okText="Undo check-in"
        danger
        required
        loading={h.isUndoing}
        themeVars={h.themeVars}
        onCancel={h.closeUndo}
        onSubmit={h.submitUndo}
      />
    </>
  );
};

export default Arrivals;
