import { Alert, Button, Input, Skeleton, Switch, Table } from "antd";
import { LuSearch } from "react-icons/lu";
import CheckInModal from "../../components/checkin/CheckInModal";
import PageHeader from "../../components/common/page/PageHeader";
import StatusPill from "../../components/common/status/StatusPill";
import { useLiveMonitorHook } from "../../hook/checkin/live.monitor.hook";
import type { ICheckInDeviceResponse } from "../../models/data/checkin/checkin.response";
import * as styles from "../../styles/checkin/checkin.css";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as stat from "../../styles/dashboard/dashboard.css";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatClock, formatCount, nameInitials } from "../../utils/format.utils";

const DEVICE_STATUS = {
  online: { tone: "success", label: "Online" },
  offline: { tone: "warning", label: "Offline" },
  retired: { tone: "neutral", label: "Retired" },
} as const;

/** Check-In Station · Live monitor. */
const LiveMonitor = () => {
  const h = useLiveMonitorHook();
  const d = h.data;

  return (
    <>
      <PageHeader
        subtitle={h.subtitle}
        actions={
          <span className={styles.gateSwitch}>
            <Switch
              checked={h.gatesOpen}
              loading={h.isTogglingGates}
              onChange={h.toggleGates}
              aria-label="Gates open"
            />
            {h.gatesOpen ? "Gates open" : "Gates closed"}
          </span>
        }
      />

      {h.error != null && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={getApiErrorMessage(h.error, "The monitor didn’t load.")}
          action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
        />
      )}

      <div className={stat.stats}>
        <section className={`${card} ${stat.stat}`}>
          <h2 className={stat.statTitle}>Checked in</h2>
          <span className={stat.statValue}>
            {d ? formatCount(d.alumni.checkedIn) : "—"}{" "}
            <span className={stat.statUnit}>of {d ? formatCount(d.alumni.expected) : "—"} alumni</span>
          </span>
        </section>
        <section className={`${card} ${stat.stat}`}>
          <h2 className={stat.statTitle}>Guests checked in</h2>
          <span className={stat.statValue}>
            {d ? formatCount(d.guests.checkedIn) : "—"}{" "}
            <span className={stat.statUnit}>of {d ? formatCount(d.guests.expected) : "—"}</span>
          </span>
        </section>
        <section className={`${card} ${stat.stat}`}>
          <h2 className={stat.statTitle}>Attendance</h2>
          <span className={stat.statValue}>{h.attendance || "—"}</span>
          <span className={stat.meter} aria-hidden>
            <span className={stat.meterFill} style={{ width: h.attendance || 0 }} />
          </span>
        </section>
        <section className={`${card} ${stat.stat}`}>
          <h2 className={stat.statTitle}>Waiting to sync</h2>
          <span className={stat.statValue}>{d ? formatCount(h.waitingToSync) : "—"}</span>
          <span className={stat.statFoot}>{d ? h.offlineLine : ""}</span>
        </section>
      </div>

      <div className={cms.split}>
        <div className={cms.stack}>
          <section className={card} aria-label="Check someone in">
            <div className={cms.cardHead}>
              <h2 className={cms.cardTitle}>Check someone in</h2>
              {!h.gatesOpen && <StatusPill tone="warning">Gates closed</StatusPill>}
            </div>
            <div className={styles.searchBody}>
              <Input
                allowClear
                size="large"
                prefix={<LuSearch aria-hidden />}
                placeholder="Name, registration number or pass code"
                value={h.searchInput}
                onChange={(e) => h.setSearchInput(e.target.value)}
                onPressEnter={h.submitSearch}
                aria-label="Name, registration number or pass code"
              />
              {h.results.length > 0 && (
                <ul className={styles.results} aria-label="Search results">
                  {h.results.map((p) => (
                    <li key={p.registrantId}>
                      <button type="button" className={styles.result} onClick={() => h.openResult(p)}>
                        <span className={styles.avatar} aria-hidden>{nameInitials(p.fullName)}</span>
                        <span className={styles.listText}>
                          <strong>{p.fullName}</strong>
                          <span className={styles.listMeta}>Batch {p.batch} · {p.referenceNo}</span>
                        </span>
                        {p.checkedInAt ? (
                          <StatusPill tone="solidSuccess">Checked in {formatClock(p.checkedInAt)}</StatusPill>
                        ) : (
                          <StatusPill tone="neutral">Not checked in</StatusPill>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {h.hasSearched && !h.isSearching && h.results.length === 0 && (
                <span className={cms.muted}>No registration matches that.</span>
              )}
              <span className={cms.hint}>
                Searches name, registration number and batch. Paste or scan a pass code and press Enter.
              </span>
            </div>
          </section>

          <section className={`${card} ${cms.tableCard}`} aria-label="Devices">
            <div className={cms.cardHead}>
              <h2 className={cms.cardTitle}>Devices</h2>
            </div>
            <Table<ICheckInDeviceResponse>
              rowKey="id"
              dataSource={d?.devices ?? []}
              loading={h.isLoading}
              pagination={false}
              scroll={{ x: 640 }}
              locale={{ emptyText: "No check-in devices for this event." }}
              columns={[
                { title: "Device", dataIndex: "name", render: (v: string) => <span className={cms.strong}>{v}</span> },
                {
                  title: "Staff",
                  key: "staff",
                  render: (_, x) =>
                    x.staffName ? `${x.staffName}${x.staffRole ? ` · ${x.staffRole}` : ""}` : <span className={cms.muted}>—</span>,
                },
                {
                  title: "Status",
                  dataIndex: "status",
                  render: (v: ICheckInDeviceResponse["status"]) => (
                    <StatusPill tone={DEVICE_STATUS[v].tone}>{DEVICE_STATUS[v].label}</StatusPill>
                  ),
                },
                { title: "Check-ins", dataIndex: "checkIns", align: "right", render: (v: number) => formatCount(v) },
                { title: "Unsynced", dataIndex: "unsynced", align: "right", render: (v: number) => formatCount(v) },
                {
                  title: "Last seen",
                  dataIndex: "lastSeenAt",
                  render: (v?: string) => (v ? formatClock(v) : <span className={cms.muted}>—</span>),
                },
              ]}
            />
          </section>
        </div>

        <div className={cms.stack}>
          <section className={card} aria-label="Latest check-ins">
            <div className={cms.cardHead}>
              <h2 className={cms.cardTitle}>Latest check-ins</h2>
            </div>
            {h.isLoading && <Skeleton active style={{ padding: 20 }} />}
            {d && d.latest.length === 0 && <p className={cms.empty}>No one has checked in yet.</p>}
            <ul className={styles.list}>
              {d?.latest.map((x) => (
                <li key={x.registrantId} className={styles.listRow}>
                  <span className={styles.avatar} aria-hidden>{nameInitials(x.fullName)}</span>
                  <span className={styles.listText}>
                    <button type="button" className={styles.listName} onClick={() => h.action.open(x.registrantId)}>
                      {x.fullName}
                    </button>
                    <span className={styles.listMeta}>
                      Batch {x.batch} · {x.gate}
                      {x.guestsIn > 0 && ` · +${x.guestsIn} ${x.guestsIn === 1 ? "guest" : "guests"}`}
                    </span>
                  </span>
                  <span className={styles.listTime}>{formatClock(x.checkedInAt)}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className={card} aria-label="Overrides and manual check-ins">
            <div className={cms.cardHead}>
              <h2 className={cms.cardTitle}>Overrides and manual check-ins</h2>
            </div>
            {d && d.exceptions.length === 0 && <p className={cms.empty}>None yet. Every check-in so far was a pass scan.</p>}
            <ul className={styles.list}>
              {d?.exceptions.map((x) => (
                <li key={x.id} className={styles.listRow}>
                  <span className={styles.listText}>
                    <span className={cms.strong}>
                      {x.method === "override" ? "Override" : "Manual check-in"} · {x.name}
                    </span>
                    <span className={styles.listMeta}>
                      {[x.reason, x.guestOf && `guest of ${x.guestOf}`, x.by && `by ${x.by}`, formatClock(x.checkedInAt)]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <CheckInModal a={h.action} />
    </>
  );
};

export default LiveMonitor;
