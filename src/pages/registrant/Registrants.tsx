import { Alert, Avatar, Button, Input, Select, Table } from "antd";
import { LuDownload, LuPlus, LuSearch } from "react-icons/lu";
import PageHeader from "../../components/common/page/PageHeader";
import StatusPill from "../../components/common/status/StatusPill";
import RegistrantFormModal from "../../components/registrant/RegistrantFormModal";
import { useRegistrantsHook } from "../../hook/registrant/registrants.hook";
import type { IRegistrantRowResponse } from "../../models/data/registrant/registrant.response";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as dash from "../../styles/dashboard/dashboard.css";
import * as styles from "../../styles/registrant/registrant.css";
import { formatCount, formatShortDate, nameInitials } from "../../utils/format.utils";
import { checkInStatus, PAYMENT_STATUS, REGISTRATION_STATUS } from "../../utils/registrant.status.utils";

/** Registrants · All registrants: search and filter every registration, add one at the office. */
const Registrants = () => {
  const h = useRegistrantsHook();

  return (
    <>
      <PageHeader
        subtitle={h.subtitle}
        actions={
          <>
            <Button icon={<LuDownload />} onClick={h.goToExports}>
              Export
            </Button>
            <Button type="primary" icon={<LuPlus />} onClick={h.form.openNew}>
              Add registrant
            </Button>
          </>
        }
      />

      {h.duplicates && (
        <div className={cms.banner} style={{ marginBottom: 16 }} role="status">
          <span className={cms.bannerText}>
            <strong className={cms.bannerTitle}>{formatCount(h.duplicates.total)} possible duplicates</strong>
            {h.duplicates.parts.map(([label, n]) => `${label} ${formatCount(n)}`).join(" · ")}
          </span>
          <Button onClick={h.toggleDuplicates}>{h.duplicatesOnly ? "Show everyone" : "Review duplicates"}</Button>
        </div>
      )}

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.error}
          action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
        />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-label="Registrants">
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Search name, registration no., email or mobile"
            aria-label="Search name, registration no., email or mobile"
            value={h.searchInput}
            onChange={(e) => h.setSearchInput(e.target.value)}
            style={{ width: 340 }}
          />
          <Select allowClear placeholder="Status: All" value={h.registration} onChange={h.setRegistration} options={h.registrationOptions} style={{ width: 150 }} />
          <Select allowClear placeholder="Payment: All" value={h.payment} onChange={h.setPayment} options={h.paymentOptions} style={{ width: 190 }} />
          <Select
            allowClear
            showSearch
            placeholder="Batch: All"
            value={h.batch}
            onChange={h.setBatch}
            options={h.batchOptions}
            optionFilterProp="label"
            style={{ width: 140 }}
          />
          <Select allowClear placeholder="Type: All" value={h.typeId} onChange={h.setTypeId} options={h.typeOptions} style={{ width: 170 }} />
          <span className={cms.spacer} />
          {h.isFiltered && (
            <Button type="link" onClick={h.clearFilters}>
              Clear filters
            </Button>
          )}
        </div>

        <Table<IRegistrantRowResponse>
          rowKey="id"
          loading={h.isLoading || (h.isFetching && !h.rows.length)}
          dataSource={h.rows}
          scroll={{ x: 1000 }}
          rowClassName={() => styles.clickableRow}
          onRow={(row) => ({ onClick: () => h.open(row.id) })}
          locale={{ emptyText: h.isFiltered ? "No registrants match these filters." : "No registrations yet." }}
          pagination={{
            current: h.page,
            pageSize: h.pageSize,
            total: h.total,
            onChange: h.setPage,
            showSizeChanger: false,
            showTotal: (total, [first, last]) => `Showing ${formatCount(first)}–${formatCount(last)} of ${formatCount(total)}`,
          }}
          columns={[
            {
              title: "Registrant",
              key: "registrant",
              render: (_, row) => (
                <span className={dash.person}>
                  <Avatar size={30} className={dash.personAvatar}>
                    {nameInitials(row.fullName)}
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
                      {row.fullName}
                    </a>
                    <span className={dash.personRef}>{row.referenceNo}</span>
                  </span>
                </span>
              ),
            },
            { title: "Batch", dataIndex: "batch", width: 110, render: (batch: number) => `Batch ${batch}` },
            { title: "Type", dataIndex: "typeName", width: 150, render: (type: string) => <span className={cms.muted}>{type}</span> },
            { title: "Guests", dataIndex: "guests", width: 80, align: "right" },
            {
              title: "Registration",
              key: "registration",
              width: 130,
              render: (_, row) => (
                <StatusPill tone={REGISTRATION_STATUS[row.registrationStatus].tone}>
                  {REGISTRATION_STATUS[row.registrationStatus].label}
                </StatusPill>
              ),
            },
            {
              title: "Payment",
              key: "payment",
              width: 180,
              render: (_, row) => (
                <StatusPill tone={PAYMENT_STATUS[row.paymentStatus].tone}>{PAYMENT_STATUS[row.paymentStatus].label}</StatusPill>
              ),
            },
            {
              title: "Check-in",
              key: "checkIn",
              width: 140,
              render: (_, row) => {
                const s = checkInStatus(row.checkedInAt);
                return <StatusPill tone={s.tone}>{s.label}</StatusPill>;
              },
            },
            {
              title: "Registered",
              dataIndex: "createdAt",
              width: 120,
              render: (at: string) => <span style={{ whiteSpace: "nowrap" }}>{formatShortDate(at)}</span>,
            },
          ]}
        />
      </section>

      <RegistrantFormModal h={h.form} />
    </>
  );
};

export default Registrants;
