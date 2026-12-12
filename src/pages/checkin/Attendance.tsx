import { Alert, Button, Input, Popconfirm, Select, Table } from "antd";
import { LuSearch } from "react-icons/lu";
import CheckInModal from "../../components/checkin/CheckInModal";
import PageHeader from "../../components/common/page/PageHeader";
import StatusPill from "../../components/common/status/StatusPill";
import { ATTENDANCE_STATUSES, useAttendanceHook } from "../../hook/checkin/attendance.hook";
import type { IAttendanceRowResponse } from "../../models/data/checkin/checkin.response";
import * as styles from "../../styles/checkin/checkin.css";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as stat from "../../styles/dashboard/dashboard.css";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatClock, nameInitials } from "../../utils/format.utils";

const dash = <span className={cms.muted}>—</span>;

/** Check-In Station · Attendance. */
const Attendance = () => {
  const h = useAttendanceHook();

  return (
    <>
      <PageHeader subtitle={h.subtitle} />

      {h.error != null && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={getApiErrorMessage(h.error, "The attendance list didn’t load.")}
          action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
        />
      )}

      <div className={cms.split}>
        <section className={`${card} ${cms.tableCard}`} aria-label="Attendance">
          <div className={cms.toolbar}>
            <Input
              allowClear
              prefix={<LuSearch aria-hidden />}
              placeholder="Search name or registration no."
              value={h.searchInput}
              onChange={(e) => h.setSearchInput(e.target.value)}
              style={{ width: 260 }}
              aria-label="Search name or registration no."
            />
            <Select
              prefix="Status:"
              value={h.status}
              onChange={h.setStatus}
              options={ATTENDANCE_STATUSES}
              style={{ width: 200 }}
            />
            <Select
              prefix="Gate:"
              allowClear
              placeholder="All"
              value={h.gate}
              onChange={h.setGate}
              options={h.gates.map((g) => ({ value: g, label: g }))}
              style={{ width: 150 }}
            />
            <Select
              prefix="Batch:"
              allowClear
              showSearch
              placeholder="All"
              value={h.batch}
              onChange={h.setBatch}
              options={h.batches.map((b) => ({ value: b, label: String(b) }))}
              style={{ width: 150 }}
            />
          </div>
          <Table<IAttendanceRowResponse>
            rowKey="registrantId"
            dataSource={h.rows}
            loading={h.isLoading || h.isFetching}
            pagination={false}
            scroll={{ x: 860 }}
            locale={{ emptyText: "No one matches these filters." }}
            columns={[
              {
                title: "Alumnus",
                key: "alumnus",
                render: (_, r) => (
                  <span className={styles.who} style={{ margin: 0 }}>
                    <span className={styles.avatar} aria-hidden>{nameInitials(r.fullName)}</span>
                    <span className={styles.listText}>
                      <button type="button" className={styles.listName} onClick={() => h.action.open(r.registrantId)}>
                        {r.fullName}
                      </button>
                      <span className={styles.listMeta}>{r.referenceNo}</span>
                    </span>
                  </span>
                ),
              },
              { title: "Batch", dataIndex: "batch", width: 110, render: (v: number) => `Batch ${v}` },
              {
                title: "Guests in",
                key: "guests",
                width: 100,
                render: (_, r) => (r.guestsTotal ? `${r.guestsIn} of ${r.guestsTotal}` : dash),
              },
              {
                title: "Time",
                dataIndex: "checkedInAt",
                width: 150,
                render: (v?: string) => (v ? formatClock(v) : <StatusPill tone="neutral">Not checked in</StatusPill>),
              },
              { title: "Gate", dataIndex: "gate", width: 100, render: (v?: string) => v ?? dash },
              { title: "By", dataIndex: "by", width: 120, render: (v?: string) => v ?? dash },
              {
                title: <span className={cms.muted}>Action</span>,
                key: "action",
                width: 130,
                align: "right",
                render: (_, r) =>
                  r.checkedInAt ? (
                    <Popconfirm
                      title={`Undo ${r.fullName}’s check-in?`}
                      description="Their guests’ check-ins are undone too."
                      okText="Undo check-in"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => h.action.undo(r.registrantId)}
                    >
                      <Button size="small" danger>Undo</Button>
                    </Popconfirm>
                  ) : (
                    <Button size="small" type="primary" onClick={() => h.action.open(r.registrantId)}>
                      Check in
                    </Button>
                  ),
              },
            ]}
          />
          {h.total > 0 && (
            <div className={styles.footer}>
              <span>{h.range}</span>
              <span className={cms.rowActions} style={{ width: "auto" }}>
                <Button size="small" disabled={h.page <= 1} onClick={() => h.setPage(h.page - 1)}>
                  Previous
                </Button>
                <Button size="small" disabled={h.page * h.pageSize >= h.total} onClick={() => h.setPage(h.page + 1)}>
                  Next
                </Button>
              </span>
            </div>
          )}
        </section>

        <section className={card} aria-label="By batch">
          <div className={cms.cardHead}>
            <h2 className={cms.cardTitle}>By batch</h2>
          </div>
          {h.byBatch.length === 0 && <p className={cms.empty}>No registrations yet.</p>}
          {h.byBatch.map((b) => (
            <div key={b.batch} className={styles.batchRow}>
              <span className={styles.batchHead}>
                <span>Batch {b.batch}</span>
                <strong>{b.percent}</strong>
              </span>
              <span className={stat.meter} aria-hidden>
                <span className={stat.meterFill} style={{ width: b.percent }} />
              </span>
            </div>
          ))}
        </section>
      </div>

      <CheckInModal a={h.action} />
    </>
  );
};

export default Attendance;
