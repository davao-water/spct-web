import { Alert, Button, Input, Modal, Pagination, Select, Skeleton, Table } from "antd";
import { LuSearch } from "react-icons/lu";
import StatusPill from "../../../components/common/status/StatusPill";
import UsersTop from "../../../components/spct/admin/UsersTop";
import { SESSION_PILL } from "../../../components/spct/admin/admin.utils";
import { useUsersSessionsHook } from "../../../hook/spct/users.sessions.hook";
import type { IStaffSession } from "../../../models/data/spct/spct.admin.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as dash from "../../../styles/dashboard/dashboard.css";
import * as styles from "../../../styles/spct/admin.css";
import * as merch from "../../../styles/spct/merch.css";
import { formatPht } from "../../../utils/spct.merch.utils";

/** Sessions: staff sign-ins to this event. Ending one signs that browser out. */
const UsersSessions = () => {
  const h = useUsersSessionsHook();
  const empty = h.isFiltered ? (
    <span>
      No sessions match.{" "}
      <Button type="link" onClick={h.clear}>
        Clear filters
      </Button>
    </span>
  ) : (
    "Nobody is signed in right now."
  );
  const name = (s: IStaffSession) => (
    <>
      {s.name}
      {s.current && <span className={styles.you}>(this browser)</span>}
    </>
  );
  const endButton = (s: IStaffSession, size?: "small") =>
    h.canEnd(s) ? (
      <Button size={size} danger onClick={() => h.open(s)} aria-label={s.current ? "End session and sign out of this browser" : `End session for ${s.name}`}>
        End session
      </Button>
    ) : null;

  return (
    <>
      <UsersTop />

      {h.loadError && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.loadError} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-labelledby="sessions-title">
        <div className={cms.cardHead}>
          <h2 id="sessions-title" className={cms.cardTitle}>
            Sessions
          </h2>
          <span className={cms.cardNote}>Idle after 30 minutes · ended after 12 hours · Philippine time</span>
        </div>
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Name"
            aria-label="Search sessions by name"
            value={h.search}
            onChange={(e) => h.setSearch(e.target.value)}
            style={{ width: 220, maxWidth: "100%" }}
          />
          <Select aria-label="Session status" value={h.filter} onChange={h.setFilter} options={h.filterOptions} style={{ width: 230 }} />
          <span className={cms.spacer} />
          {h.isFiltered && (
            <Button type="link" onClick={h.clear}>
              Clear
            </Button>
          )}
        </div>

        {h.isFirstLoad && !h.loadError ? (
          <div className={cms.cardBody} aria-busy="true">
            <Skeleton active title={false} paragraph={{ rows: 5 }} />
          </div>
        ) : h.isPhone ? (
          <>
            {h.rows.length ? (
              <ul className={styles.records} aria-label="Sessions">
                {h.rows.map((s) => (
                  <li key={s.id} className={styles.record}>
                    <div className={styles.recordHead}>
                      <span className={merch.cellMain}>{name(s)}</span>
                      <StatusPill tone={SESSION_PILL[s.status].tone}>{SESSION_PILL[s.status].label}</StatusPill>
                    </div>
                    <dl className={styles.recordFacts}>
                      <dt>Signed in</dt>
                      <dd>{formatPht(s.startedAt)}</dd>
                      <dt>Last active</dt>
                      <dd>{formatPht(s.lastSeen)}</dd>
                      <dt>{s.revokedAt ? "Ended" : "Ends by"}</dt>
                      <dd>{formatPht(s.revokedAt ?? s.expiresAt)}</dd>
                    </dl>
                    {endButton(s)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={cms.cardBody}>{empty}</p>
            )}
            {h.total > h.pageSize && (
              <div className={styles.recordPager}>
                <Pagination simple current={h.page} pageSize={h.pageSize} total={h.total} onChange={h.onPage} />
              </div>
            )}
          </>
        ) : (
          <Table<IStaffSession>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            scroll={{ x: 860 }}
            pagination={{
              current: h.page,
              pageSize: h.pageSize,
              total: h.total,
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50, 100],
              hideOnSinglePage: h.total <= 10,
              showTotal: (n, [a, b]) => `${a}–${b} of ${n}`,
              onChange: h.onPage,
            }}
            locale={{ emptyText: empty }}
            columns={[
              { title: "Person", key: "name", render: (_, s) => <span className={merch.cellMain}>{name(s)}</span> },
              {
                title: "Status",
                key: "status",
                width: 120,
                render: (_, s) => <StatusPill tone={SESSION_PILL[s.status].tone}>{SESSION_PILL[s.status].label}</StatusPill>,
              },
              { title: "Signed in", key: "startedAt", width: 180, render: (_, s) => <span className={merch.nowrap}>{formatPht(s.startedAt)}</span> },
              { title: "Last active", key: "lastSeen", width: 180, render: (_, s) => <span className={merch.nowrap}>{formatPht(s.lastSeen)}</span> },
              {
                title: "Ends",
                key: "ends",
                width: 190,
                render: (_, s) => (
                  <span className={merch.cellStack}>
                    <span className={merch.nowrap}>{formatPht(s.revokedAt ?? s.expiresAt)}</span>
                    <span className={merch.cellSub}>{s.revokedAt ? "Ended by staff" : s.status === "expired" ? "Expired" : "At the latest"}</span>
                  </span>
                ),
              },
              { title: <span className={dash.visuallyHidden}>Actions</span>, key: "actions", width: 140, render: (_, s) => endButton(s, "small") },
            ]}
          />
        )}
      </section>

      <Modal
        open={!!h.ending}
        title={h.ending?.current ? "End your own session?" : "End this session?"}
        onCancel={h.close}
        styles={{ content: h.themeVars }}
        width={460}
        maskClosable={!h.isEnding}
        footer={
          <>
            <Button onClick={h.close} disabled={h.isEnding}>
              Keep session
            </Button>
            <Button type="primary" danger loading={h.isEnding} onClick={h.confirm}>
              {h.ending?.current ? "End and sign out" : "End session"}
            </Button>
          </>
        }
      >
        <p style={{ marginTop: 0 }}>
          {h.ending?.current
            ? "This is the browser you are using. Ending it signs you out here at once."
            : `${h.ending?.name ?? "They"} will be signed out on that browser's next request. Their account and roles stay; they can sign in again.`}
        </p>
        {h.error && <Alert type="error" showIcon message={h.error} />}
      </Modal>
    </>
  );
};

export default UsersSessions;
