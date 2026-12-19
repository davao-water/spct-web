import { Alert, Button, Input, Select, Skeleton, Table, Tooltip } from "antd";
import { LuSearch, LuSquarePen } from "react-icons/lu";
import StatusPill from "../../../components/common/status/StatusPill";
import EventDayTop from "../../../components/spct/eventday/EventDayTop";
import { INCIDENT_FILTERS, useEventDayIncidentsHook } from "../../../hook/spct/eventday.incidents.hook";
import type { IOperation } from "../../../models/data/spct/spct.eventday.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as registrant from "../../../styles/registrant/registrant.css";
import * as merch from "../../../styles/spct/merch.css";
import { incidentTone, priorityTone } from "../../../utils/spct.eventday.utils";
import { formatPht } from "../../../utils/spct.merch.utils";

/** Event day · Incidents: the register; each row opens the incident with its history. */
const EventDayIncidents = () => {
  const h = useEventDayIncidentsHook();

  return (
    <>
      <EventDayTop />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-labelledby="ed-register">
        <div className={cms.cardHead}>
          <h2 id="ed-register" className={cms.cardTitle}>
            Incident register
          </h2>
        </div>
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Issue, owner, station or status"
            aria-label="Search incidents"
            value={h.search}
            onChange={(e) => h.setSearch(e.target.value)}
            style={{ width: 280 }}
          />
          <Select aria-label="Filter incidents" value={h.filter} onChange={h.setFilter} options={INCIDENT_FILTERS} style={{ width: 200 }} />
          <span className={cms.spacer} />
          {h.isFiltered && (
            <Button type="link" onClick={h.clear}>
              Clear
            </Button>
          )}
        </div>

        {h.isFirstLoad ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 6 }} />
          </div>
        ) : (
          <Table<IOperation>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            scroll={{ x: 920 }}
            rowClassName={() => registrant.clickableRow}
            onRow={(c) => ({ onClick: () => h.open(c.id) })}
            pagination={{
              current: h.page,
              pageSize: h.pageSize,
              total: h.total,
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50, 100],
              hideOnSinglePage: h.total <= 10,
              onChange: h.onPage,
            }}
            locale={{
              emptyText: h.isFiltered ? (
                <span>
                  No incidents match.{" "}
                  <Button type="link" onClick={h.clear}>
                    Clear
                  </Button>
                </span>
              ) : (
                <span>
                  No incidents logged.{" "}
                  {h.canLog && (
                    <Button type="link" onClick={h.logIncident}>
                      Log incident
                    </Button>
                  )}
                </span>
              ),
            }}
            columns={[
              {
                title: "Incident",
                key: "title",
                render: (_, c) => (
                  <span className={merch.cellStack}>
                    <span className={merch.cellMain}>{c.title}</span>
                    <span className={merch.cellSub}>{c.station ?? "Venue"}</span>
                  </span>
                ),
              },
              {
                title: "Priority",
                key: "priority",
                width: 120,
                render: (_, c) => <StatusPill tone={priorityTone(c.priority)}>{c.priority ?? "Normal"}</StatusPill>,
              },
              { title: "Owner", key: "owner", width: 160, render: (_, c) => c.ownerLabel ?? "—" },
              { title: "Status", key: "status", width: 140, render: (_, c) => <StatusPill tone={incidentTone(c.status)}>{c.status}</StatusPill> },
              {
                title: "Updated · PHT",
                key: "updated",
                width: 200,
                render: (_, c) => (
                  <span className={merch.cellStack}>
                    <span className={merch.nowrap}>{formatPht(c.updatedAt)}</span>
                    <span className={merch.cellSub}>{c.updatedBy}</span>
                  </span>
                ),
              },
              {
                title: "",
                key: "edit",
                width: 56,
                render: (_, c) => (
                  <Tooltip title="Update incident and view history">
                    <Button
                      type="text"
                      icon={<LuSquarePen />}
                      aria-label={`Update ${c.title} and view history`}
                      onClick={(e) => {
                        e.stopPropagation();
                        h.open(c.id);
                      }}
                    />
                  </Tooltip>
                ),
              },
            ]}
          />
        )}
      </section>
    </>
  );
};

export default EventDayIncidents;
