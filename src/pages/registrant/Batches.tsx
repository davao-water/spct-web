import { Alert, Button, Input, Select, Table } from "antd";
import { LuDownload, LuSearch } from "react-icons/lu";
import PageHeader from "../../components/common/page/PageHeader";
import { useBatchesHook } from "../../hook/registrant/batches.hook";
import type { IBatchStatResponse } from "../../models/data/registrant/registrant.response";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/registrant/registrant.css";
import { formatCount, formatPercent } from "../../utils/format.utils";
import { DEPARTMENTS } from "../../utils/registrant.labels.utils";

type IRow = IBatchStatResponse & { rank: number };

/** Registrants · Batches: how many came from each batch. */
const Batches = () => {
  const h = useBatchesHook();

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

      <div className={styles.stats}>
        <div className={`${card} ${styles.stat}`}>
          <div className={styles.statLabel}>Batches represented</div>
          <div className={styles.statValue}>
            {formatCount(h.represented)}
            <span className={styles.statNote}>of {formatCount(h.activeBatches)} active batches</span>
          </div>
        </div>
        <div className={`${card} ${styles.stat}`}>
          <div className={styles.statLabel}>Top batch</div>
          <div className={styles.statValue}>
            {h.top ? `Batch ${h.top.batch}` : "—"}
            {h.top && <span className={styles.statNote}>{formatCount(h.top.registered)} registered</span>}
          </div>
        </div>
        <div className={`${card} ${styles.stat}`}>
          <div className={styles.statLabel}>Names shown on batch page</div>
          <div className={styles.statValue}>
            {formatCount(h.namesShown)}
            <span className={styles.statNote}>alumni opted in · counts are public, names opt-in</span>
          </div>
        </div>
      </div>

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.error}
          action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
        />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-label="Batches">
        <div className={cms.toolbar}>
          <Input
            allowClear
            prefix={<LuSearch aria-hidden />}
            placeholder="Search batch year"
            aria-label="Search batch year"
            inputMode="numeric"
            value={h.search}
            onChange={(e) => h.setSearch(e.target.value)}
            style={{ width: 220 }}
          />
          <Select allowClear placeholder="Department: All" value={h.department} onChange={h.setDepartment} options={DEPARTMENTS} style={{ width: 200 }} />
        </div>

        <Table<IRow>
          rowKey="batch"
          loading={h.isLoading}
          dataSource={h.rows}
          scroll={{ x: 820 }}
          rowClassName={() => styles.clickableRow}
          onRow={(row) => ({ onClick: () => h.openBatch(row.batch) })}
          locale={{ emptyText: h.search ? "No batch matches that year." : "No registrations yet." }}
          pagination={{
            current: h.page,
            pageSize: h.pageSize,
            onChange: h.setPage,
            showSizeChanger: false,
            showTotal: (total, [first, last]) => `Showing ${formatCount(first)}–${formatCount(last)} of ${formatCount(total)}`,
          }}
          columns={[
            { title: "Rank", dataIndex: "rank", width: 70 },
            { title: "Batch", dataIndex: "batch", width: 120, render: (batch: number) => <span className={cms.strong}>Batch {batch}</span> },
            {
              title: "Share of top batch",
              key: "share",
              render: (_, row) => (
                <span
                  className={styles.bar}
                  role="img"
                  aria-label={`${formatPercent(row.registered, h.topRegistered, 0)} of the top batch`}
                >
                  <span className={styles.barFill} style={{ width: `${h.topRegistered ? (row.registered / h.topRegistered) * 100 : 0}%` }} />
                </span>
              ),
            },
            { title: "Registered", dataIndex: "registered", width: 110, align: "right", render: formatCount },
            { title: "Confirmed", dataIndex: "confirmed", width: 110, align: "right", render: formatCount },
            { title: "Guests", dataIndex: "guests", width: 90, align: "right", render: formatCount },
            {
              title: "Confirmed %",
              key: "rate",
              width: 120,
              align: "right",
              render: (_, row) => formatPercent(row.confirmed, row.registered, 0),
            },
          ]}
        />
      </section>
    </>
  );
};

export default Batches;
