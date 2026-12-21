import { Alert, Button, Input, Select, Skeleton, Table } from "antd";
import { LuSearch } from "react-icons/lu";
import StatusPill from "../../../components/common/status/StatusPill";
import CommTop from "../../../components/spct/communications/CommTop";
import { deliveryPill } from "../../../components/spct/communications/comm.utils";
import { useCommDeliveriesHook } from "../../../hook/spct/comm.deliveries.hook";
import type { IDelivery } from "../../../models/data/spct/spct.comm.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as merch from "../../../styles/spct/merch.css";
import { formatPht } from "../../../utils/spct.merch.utils";

/** Delivery log: what happened to each person's copy, and why a copy was skipped or failed. */
const CommDeliveries = () => {
  const h = useCommDeliveriesHook();

  return (
    <>
      <CommTop />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-labelledby="comm-log">
        <div className={cms.cardHead}>
          <h2 id="comm-log" className={cms.cardTitle}>
            Delivery log
          </h2>
          <span className={cms.cardNote}>One row per person per message · Philippine time</span>
        </div>
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Recipient or subject"
            aria-label="Search the delivery log"
            value={h.search}
            onChange={(e) => h.setSearch(e.target.value)}
            style={{ width: 240 }}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            aria-label="Message"
            placeholder="All messages"
            value={h.campaign}
            onChange={h.setCampaign}
            options={h.campaignOptions}
            style={{ width: 280 }}
          />
          <Select allowClear aria-label="Status" placeholder="All statuses" value={h.status} onChange={h.setStatus} options={h.statusOptions} style={{ width: 170 }} />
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
          <Table<IDelivery>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            scroll={{ x: 1000 }}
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
                  No copies match.{" "}
                  <Button type="link" onClick={h.clear}>
                    Clear
                  </Button>
                </span>
              ) : (
                "No copies yet. Approved messages appear here, one row per person."
              ),
            }}
            columns={[
              {
                title: "Recipient",
                key: "recipient",
                render: (_, d) => (
                  <span className={merch.cellStack}>
                    <span className={merch.cellMain}>
                      {d.recipient ?? "Removed registration"}
                      {d.batch ? ` · ${d.batch}` : ""}
                    </span>
                    <span className={merch.cellSub}>{d.address ?? "No address on this copy"}</span>
                  </span>
                ),
              },
              { title: "Subject", key: "subject", render: (_, d) => <span style={{ overflowWrap: "anywhere" }}>{d.subject}</span> },
              {
                title: "Status",
                key: "status",
                width: 200,
                render: (_, d) => {
                  const p = deliveryPill(d.status);
                  return (
                    <span className={merch.cellStack}>
                      <StatusPill tone={p.tone}>{p.label}</StatusPill>
                      {d.reason && <span className={merch.cellSub}>{d.reason}</span>}
                      {d.attempts > 1 && <span className={merch.cellSub}>{d.attempts} attempts</span>}
                    </span>
                  );
                },
              },
              {
                title: "Time · PHT",
                key: "time",
                width: 200,
                render: (_, d) => (
                  <span className={merch.cellStack}>
                    <span className={merch.nowrap}>{formatPht(d.sentAt ?? d.updatedAt ?? d.createdAt)}</span>
                    <span className={merch.cellSub}>{d.sentAt ? "Sent" : d.updatedAt ? "Updated" : "Queued"}</span>
                  </span>
                ),
              },
              { title: "Approved by", key: "approver", width: 160, render: (_, d) => d.approvedBy ?? "—" },
            ]}
          />
        )}
      </section>
    </>
  );
};

export default CommDeliveries;
