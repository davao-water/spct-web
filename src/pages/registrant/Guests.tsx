import { Alert, Avatar, Button, Input, Popconfirm, Select, Table } from "antd";
import { LuDownload, LuPencil, LuSearch, LuTrash2 } from "react-icons/lu";
import PageHeader from "../../components/common/page/PageHeader";
import StatusPill from "../../components/common/status/StatusPill";
import GuestFormModal from "../../components/registrant/GuestFormModal";
import { useGuestsHook } from "../../hook/registrant/guests.hook";
import type { IGuestRowResponse } from "../../models/data/registrant/registrant.response";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as dash from "../../styles/dashboard/dashboard.css";
import * as styles from "../../styles/registrant/registrant.css";
import { formatCount, nameInitials } from "../../utils/format.utils";
import { MEALS, mealLabel, RELATIONSHIPS, relationshipLabel } from "../../utils/registrant.labels.utils";
import { checkInStatus } from "../../utils/registrant.status.utils";

/** Registrants · Guests: everyone coming with an alumnus. */
const Guests = () => {
  const h = useGuestsHook();

  return (
    <>
      <PageHeader
        subtitle={h.subtitle}
        actions={
          <Button icon={<LuDownload />} onClick={h.goToExports}>
            Export
          </Button>
        }
      />

      {h.stats.length > 0 && (
        <div className={styles.stats}>
          {h.stats.map((s) => (
            <div key={s.label} className={`${card} ${styles.stat}`}>
              <div className={styles.statLabel}>{s.label}</div>
              <div className={styles.statValue}>
                {s.value}
                {"note" in s && s.note && <span className={styles.statNote}>{s.note}</span>}
              </div>
            </div>
          ))}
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

      <section className={`${card} ${cms.tableCard}`} aria-label="Guests">
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Search guest or registrant"
            aria-label="Search guest or registrant"
            value={h.searchInput}
            onChange={(e) => h.setSearchInput(e.target.value)}
            style={{ width: 280 }}
          />
          <Select allowClear placeholder="Relationship: All" value={h.relationship} onChange={h.setRelationship} options={RELATIONSHIPS} style={{ width: 180 }} />
          <Select allowClear placeholder="Meal: All" value={h.meal} onChange={h.setMeal} options={MEALS} style={{ width: 140 }} />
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
          <span className={cms.spacer} />
          {h.isFiltered && (
            <Button type="link" onClick={h.clearFilters}>
              Clear filters
            </Button>
          )}
        </div>

        <Table<IGuestRowResponse>
          rowKey="id"
          loading={h.isLoading}
          dataSource={h.rows}
          scroll={{ x: 960 }}
          locale={{ emptyText: h.isFiltered ? "No guests match these filters." : "No guests yet." }}
          pagination={{
            current: h.page,
            pageSize: h.pageSize,
            total: h.total,
            onChange: h.setPage,
            showSizeChanger: false,
            showTotal: (total, [first, last]) => `Showing ${formatCount(first)}–${formatCount(last)} of ${formatCount(total)}`,
          }}
          columns={[
            { title: "Guest", dataIndex: "fullName", render: (name: string) => <span className={cms.strong}>{name}</span> },
            { title: "Relationship", dataIndex: "relationship", width: 140, render: relationshipLabel },
            {
              title: "Registrant",
              key: "registrant",
              render: (_, g) => (
                <span className={dash.person}>
                  <Avatar size={26} className={dash.personAvatar}>
                    {nameInitials(g.registrantName)}
                  </Avatar>
                  <a
                    className={dash.personName}
                    href={`#${g.registrantId}`}
                    onClick={(e) => {
                      e.preventDefault();
                      h.openRegistrant(g.registrantId);
                    }}
                  >
                    {g.registrantName}
                  </a>
                </span>
              ),
            },
            { title: "Batch", dataIndex: "batch", width: 110, render: (batch: number) => `Batch ${batch}` },
            { title: "Meal", dataIndex: "meal", width: 110, render: mealLabel },
            {
              title: "Raffle",
              dataIndex: "raffleEligible",
              width: 120,
              render: (eligible: boolean) => (
                <StatusPill tone={eligible ? "success" : "neutral"}>{eligible ? "Eligible" : "Not eligible"}</StatusPill>
              ),
            },
            {
              title: "Check-in",
              key: "checkIn",
              width: 140,
              render: (_, g) => {
                const s = checkInStatus(g.checkedInAt);
                return <StatusPill tone={s.tone}>{s.label}</StatusPill>;
              },
            },
            {
              title: <span className={cms.muted}>Edit</span>,
              key: "actions",
              width: 90,
              align: "right",
              render: (_, g) => (
                <span className={cms.rowActions}>
                  <Button type="text" size="small" icon={<LuPencil />} aria-label={`Edit ${g.fullName}`} onClick={() => h.guestForm.openEdit(g)} />
                  <Popconfirm
                    title={`Remove ${g.fullName}?`}
                    description={`${g.registrantName}’s total goes down by one guest fee.`}
                    okText="Remove"
                    okButtonProps={{ danger: true }}
                    onConfirm={() => h.guestForm.remove(g)}
                  >
                    <Button type="text" size="small" danger icon={<LuTrash2 />} aria-label={`Remove ${g.fullName}`} />
                  </Popconfirm>
                </span>
              ),
            },
          ]}
        />
      </section>

      <GuestFormModal h={h.guestForm} />
    </>
  );
};

export default Guests;
