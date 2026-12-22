import { Alert, Button, Input, Pagination, Select, Skeleton, Table } from "antd";
import type { SorterResult } from "antd/es/table/interface";
import { LuSearch } from "react-icons/lu";
import StatusPill from "../../../components/common/status/StatusPill";
import MemberDialog from "../../../components/spct/admin/MemberDialog";
import UsersTop from "../../../components/spct/admin/UsersTop";
import { roleText, STAFF_PILL } from "../../../components/spct/admin/admin.utils";
import { useToken } from "../../../App";
import { useUsersTeamHook } from "../../../hook/spct/users.team.hook";
import type { IStaffListRequest } from "../../../models/data/spct/spct.admin.request";
import type { IStaffMember } from "../../../models/data/spct/spct.admin.response";
import * as dash from "../../../styles/dashboard/dashboard.css";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as styles from "../../../styles/spct/admin.css";
import * as merch from "../../../styles/spct/merch.css";
import { formatPht } from "../../../utils/spct.merch.utils";
import { themeTokenVars } from "../../../utils/theme.vars.utils";

type Sort = NonNullable<IStaffListRequest["sort"]>;

const when = (iso: string | undefined) => (iso ? formatPht(iso) : "Never");

const Roles = ({ m }: { m: IStaffMember }) =>
  m.roles.length ? (
    <span className={styles.roleLines}>
      {m.roles.map((r) => (
        <span key={r.assignmentId}>{roleText(r)}</span>
      ))}
    </span>
  ) : (
    <span className={merch.cellSub}>No role here yet</span>
  );

/** Users: everyone with a role in this event, and everyone invited from it. A row opens the person's record. */
const UsersTeam = () => {
  const h = useUsersTeamHook();
  const { token } = useToken();
  const order = (key: Sort) => (h.sort.by === key ? (h.sort.direction === "desc" ? "descend" : "ascend") : null);
  const empty = h.isFiltered ? (
    <span>
      Nobody matches.{" "}
      <Button type="link" onClick={h.clear}>
        Clear filters
      </Button>
    </span>
  ) : (
    "Nobody on the team yet. Invite the first member."
  );

  return (
    <>
      <UsersTop />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-labelledby="team-title">
        <div className={cms.cardHead}>
          <h2 id="team-title" className={cms.cardTitle}>
            Team
          </h2>
          {!h.isFirstLoad && (
            <span className={cms.cardNote} role="status">
              {h.total} {h.total === 1 ? "person" : "people"}
            </span>
          )}
        </div>
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Name or email"
            aria-label="Search the team"
            value={h.search}
            onChange={(e) => h.setSearch(e.target.value)}
            style={{ width: 240, maxWidth: "100%" }}
          />
          <Select aria-label="Account status" value={h.status} onChange={h.setStatus} options={h.statusOptions} style={{ width: 190 }} />
          <Select aria-label="Role" value={h.role} onChange={h.setRole} options={h.roleOptions} style={{ width: 220 }} />
          <span className={cms.spacer} />
          {h.isFiltered && (
            <Button type="link" onClick={h.clear}>
              Clear
            </Button>
          )}
        </div>

        {h.isFirstLoad && !h.error ? (
          <div className={cms.cardBody} aria-busy="true">
            <Skeleton active title={false} paragraph={{ rows: 6 }} />
          </div>
        ) : h.isPhone ? (
          <>
            {h.rows.length ? (
              <ul className={styles.records} aria-label="Team">
                {h.rows.map((m) => {
                  const pill = STAFF_PILL[m.status];
                  return (
                    <li key={m.id} className={styles.record}>
                      <div className={styles.recordHead}>
                        <span className={merch.cellStack}>
                          <span className={merch.cellMain}>
                            {m.name}
                            {m.you && <span className={styles.you}>(you)</span>}
                          </span>
                          <span className={merch.cellSub} style={{ overflowWrap: "anywhere" }}>
                            {m.email ?? "No email on file yet"}
                          </span>
                        </span>
                        <StatusPill tone={pill.tone}>{pill.label}</StatusPill>
                      </div>
                      <dl className={styles.recordFacts}>
                        <dt>Roles</dt>
                        <dd>
                          <Roles m={m} />
                        </dd>
                        <dt>Last active</dt>
                        <dd>{when(m.lastSeen)}</dd>
                      </dl>
                      <Button onClick={() => h.open(m)} aria-label={`Manage ${m.name}`}>
                        Manage
                      </Button>
                    </li>
                  );
                })}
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
          <Table<IStaffMember>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            scroll={{ x: 900 }}
            onChange={(_, __, sorter, extra) => {
              if (extra.action !== "sort") return;
              const s = (Array.isArray(sorter) ? sorter[0] : sorter) as SorterResult<IStaffMember>;
              h.onSort(s?.order ? (String(s.columnKey) as Sort) : undefined, s?.order);
            }}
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
              {
                title: "Name",
                key: "name",
                sorter: true,
                sortOrder: order("name"),
                render: (_, m) => (
                  <span className={merch.cellStack}>
                    <span className={merch.cellMain}>
                      {m.name}
                      {m.you && <span className={styles.you}>(you)</span>}
                    </span>
                    <span className={merch.cellSub} style={{ overflowWrap: "anywhere" }}>
                      {m.email ?? "No email on file yet"}
                    </span>
                  </span>
                ),
              },
              { title: "Roles here", key: "roles", render: (_, m) => <Roles m={m} /> },
              {
                title: "Status",
                key: "status",
                width: 140,
                sorter: true,
                sortOrder: order("status"),
                render: (_, m) => <StatusPill tone={STAFF_PILL[m.status].tone}>{STAFF_PILL[m.status].label}</StatusPill>,
              },
              {
                title: "Last active · PHT",
                key: "lastSeen",
                width: 190,
                sorter: true,
                sortOrder: order("lastSeen"),
                render: (_, m) => (
                  <span className={merch.cellStack}>
                    <span className={merch.nowrap}>{when(m.lastSeen)}</span>
                    {m.activeSessions > 0 && (
                      <span className={merch.cellSub}>
                        {m.activeSessions} open session{m.activeSessions === 1 ? "" : "s"}
                      </span>
                    )}
                  </span>
                ),
              },
              {
                title: "Invited · PHT",
                key: "invited",
                width: 190,
                sorter: true,
                sortOrder: order("invited"),
                render: (_, m) => (
                  <span className={merch.cellStack}>
                    <span className={merch.nowrap}>{when(m.invitedAt)}</span>
                    {m.invitedBy && <span className={merch.cellSub}>by {m.invitedBy}</span>}
                  </span>
                ),
              },
              {
                title: <span className={dash.visuallyHidden}>Actions</span>,
                key: "actions",
                width: 110,
                render: (_, m) => (
                  <Button size="small" onClick={() => h.open(m)} aria-label={`Manage ${m.name}`}>
                    Manage
                  </Button>
                ),
              },
            ]}
          />
        )}
      </section>

      <MemberDialog member={h.opened} onClose={h.close} themeVars={themeTokenVars(token)} />
    </>
  );
};

export default UsersTeam;
