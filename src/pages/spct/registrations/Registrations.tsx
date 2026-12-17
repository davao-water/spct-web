import { Alert, Avatar, Button, Input, Select, Skeleton, Table } from "antd";
import { LuPlus, LuSearch } from "react-icons/lu";
import PageHeader from "../../../components/common/page/PageHeader";
import StatusPill from "../../../components/common/status/StatusPill";
import AddRegistrationModal from "../../../components/spct/AddRegistrationModal";
import AttendeeDrawer from "../../../components/spct/AttendeeDrawer";
import { STATUS_FILTERS, useRegistrationsHook } from "../../../hook/spct/registrations.hook";
import type { IAttendeeRow } from "../../../models/data/spct/spct.staff.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as dash from "../../../styles/dashboard/dashboard.css";
import * as registrant from "../../../styles/registrant/registrant.css";
import { formatClock, formatCount, formatShortDate, nameInitials } from "../../../utils/format.utils";
import { ATTENDEE_STATUS, SOURCE_LABEL } from "../../../utils/spct.format.utils";

const PAGE_SIZES = [10, 20, 50, 100];

/** Registrations · All registrations: everyone registered, one row per person. */
const Registrations = () => {
  const h = useRegistrationsHook();
  const dash_ = <span className={cms.muted}>—</span>;

  return (
    <>
      <PageHeader
        subtitle="Every person registered, each with their own pass"
        actions={
          h.canAdd && (
            <Button type="primary" icon={<LuPlus />} onClick={h.openAdd}>
              Add registration
            </Button>
          )
        }
      />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.error}
          action={<Button size="small" onClick={h.refetch}>Try again</Button>}
        />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-label="Registrations">
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Search name or reference"
            aria-label="Search name or reference"
            value={h.searchInput}
            onChange={(e) => h.setSearchInput(e.target.value)}
            style={{ width: 300 }}
          />
          <Select
            allowClear
            showSearch
            placeholder="Batch: All"
            aria-label="Batch"
            value={h.batch}
            onChange={h.setBatch}
            options={h.batchOptions}
            optionFilterProp="label"
            style={{ width: 140 }}
          />
          <Select
            allowClear
            placeholder="Status: All"
            aria-label="Status"
            value={h.status}
            onChange={h.setStatus}
            options={STATUS_FILTERS}
            style={{ width: 200 }}
          />
          <span className={cms.spacer} />
          {h.isFiltered && (
            <Button type="link" onClick={h.clearFilters}>
              Clear filters
            </Button>
          )}
        </div>

        {h.isFirstLoad ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 8 }} />
          </div>
        ) : (
          <Table<IAttendeeRow>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            scroll={{ x: 960 }}
            rowClassName={() => registrant.clickableRow}
            onRow={(row) => ({ onClick: () => h.open(row.id) })}
            onChange={h.onTableChange}
            locale={{
              emptyText: h.isFiltered ? (
                <span>
                  No one matches these filters.{" "}
                  <Button type="link" onClick={h.clearFilters}>
                    Clear filters
                  </Button>
                </span>
              ) : (
                "No registrations yet."
              ),
            }}
            pagination={{
              current: h.page,
              pageSize: h.pageSize,
              total: h.total,
              showSizeChanger: true,
              pageSizeOptions: PAGE_SIZES,
              showTotal: (total, [first, last]) =>
                `Showing ${formatCount(first)}–${formatCount(last)} of ${formatCount(total)}`,
            }}
            columns={[
              {
                title: "Name",
                key: "name",
                sorter: true,
                sortOrder: h.sortOrder("name"),
                render: (_, row) => (
                  <span className={dash.person}>
                    <Avatar size={30} className={dash.personAvatar}>
                      {nameInitials(row.name)}
                    </Avatar>
                    <span className={dash.personText}>
                      <a
                        className={dash.personName}
                        href={`#${row.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          h.open(row.id);
                        }}
                      >
                        {row.name}
                      </a>
                      {row.reference && <span className={dash.personRef}>{row.reference}</span>}
                    </span>
                  </span>
                ),
              },
              {
                title: "Batch",
                key: "batch",
                dataIndex: "batch",
                width: 100,
                sorter: true,
                sortOrder: h.sortOrder("batch"),
              },
              {
                title: "Source",
                key: "source",
                width: 130,
                render: (_, row) => (row.source ? SOURCE_LABEL[row.source] : dash_),
              },
              {
                title: "Status",
                key: "status",
                width: 190,
                sorter: true,
                sortOrder: h.sortOrder("status"),
                render: (_, row) =>
                  row.status ? (
                    <StatusPill tone={ATTENDEE_STATUS[row.status].tone}>{ATTENDEE_STATUS[row.status].label}</StatusPill>
                  ) : (
                    dash_
                  ),
              },
              {
                title: "Check-in",
                key: "arrived",
                width: 160,
                render: (_, row) =>
                  row.status === undefined ? (
                    dash_
                  ) : row.arrivedAt ? (
                    <StatusPill tone="solidSuccess">In · {formatClock(row.arrivedAt)}</StatusPill>
                  ) : (
                    <StatusPill tone="neutral">Not yet</StatusPill>
                  ),
              },
              {
                title: "Registered",
                key: "registered",
                width: 130,
                sorter: true,
                sortOrder: h.sortOrder("registered"),
                render: (_, row) =>
                  row.registeredAt ? <span style={{ whiteSpace: "nowrap" }}>{formatShortDate(row.registeredAt)}</span> : dash_,
              },
            ]}
          />
        )}
      </section>

      <AttendeeDrawer attendeeId={h.openId} onClose={h.close} />
      <AddRegistrationModal open={h.adding} onClose={h.closeAdd} />
    </>
  );
};

export default Registrations;
