import { Alert, Button, Switch, Table } from "antd";
import PageHeader from "../../../components/common/page/PageHeader";
import { useBatchTotalsHook } from "../../../hook/spct/batch.totals.hook";
import type { IBatchTotal } from "../../../models/data/spct/spct.public.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as styles from "../../../styles/spct/staff.css";
import { formatCount } from "../../../utils/format.utils";

/** Batches: how many registered and how many are here, per graduation year. */
const BatchTotals = () => {
  const h = useBatchTotalsHook();

  return (
    <>
      <PageHeader subtitle="Active registrations and arrivals per graduation year" />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.error}
          action={<Button size="small" onClick={h.refetch}>Try again</Button>}
        />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-label="Batches">
        <div className={cms.toolbar}>
          <label className={cms.toggleText} style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
            <Switch size="small" checked={h.onlyRegistered} onChange={h.setOnlyRegistered} />
            Only years with registrations
          </label>
        </div>
        <Table<IBatchTotal>
          rowKey="batch"
          loading={h.isLoading}
          dataSource={h.rows}
          pagination={false}
          size="middle"
          locale={{ emptyText: h.onlyRegistered ? "No batch has registrations yet." : "No batches." }}
          columns={[
            { title: "Batch", dataIndex: "batch", render: (b: number) => <span className={cms.strong}>{b}</span> },
            { title: "Registered", dataIndex: "registered", align: "right", render: formatCount },
            { title: "Checked in", dataIndex: "present", align: "right", render: formatCount },
            {
              title: "Share here",
              key: "share",
              align: "right",
              render: (_, r) => (r.registered ? h.share(r) : <span className={cms.muted}>—</span>),
            },
          ]}
          summary={() =>
            h.rows.length > 0 && (
              <Table.Summary fixed="bottom">
                <Table.Summary.Row className={styles.totalsRow}>
                  <Table.Summary.Cell index={0}>Total ({h.rows.length} batches)</Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">{formatCount(h.registered)}</Table.Summary.Cell>
                  <Table.Summary.Cell index={2} align="right">{formatCount(h.present)}</Table.Summary.Cell>
                  <Table.Summary.Cell index={3} align="right">
                    {h.share({ registered: h.registered, present: h.present })}
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              </Table.Summary>
            )
          }
        />
      </section>
    </>
  );
};

export default BatchTotals;
