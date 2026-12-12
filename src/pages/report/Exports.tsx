import { Alert, Button, Table } from "antd";
import { LuDownload } from "react-icons/lu";
import PageHeader from "../../components/common/page/PageHeader";
import { useExportsHook } from "../../hook/report/reports.hook";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/report/report.css";

/** Reports · Exports: CSV downloads, each one written to the audit log. */
const Exports = () => {
  const h = useExportsHook();

  return (
    <>
      <PageHeader subtitle="Every export is logged in Audit Logs with your name and time" />
      <Alert
        className={styles.notice}
        type="warning"
        showIcon
        message="Exports contain personal data. Store them securely and delete them after use."
      />
      <section className={`${card} ${cms.tableCard}`} aria-label="Exports">
        <Table
          rowKey="kind"
          loading={h.isLoading}
          dataSource={h.rows}
          pagination={false}
          columns={[
            {
              title: "Export",
              key: "export",
              render: (_, row) => (
                <span className={cms.strong}>
                  {row.title}
                  <span className={cms.sub}>{row.description}</span>
                </span>
              ),
            },
            { title: "Formats", key: "formats", width: 120, render: () => "CSV" },
            {
              title: "Last exported",
              dataIndex: "last",
              width: 240,
              render: (last?: string) => last ?? <span className={cms.muted}>—</span>,
            },
            {
              title: "",
              key: "action",
              width: 120,
              align: "right",
              render: (_, row) => (
                <Button icon={<LuDownload />} loading={h.runningKind === row.kind} onClick={() => h.runExport(row.kind)}>
                  Export
                </Button>
              ),
            },
          ]}
        />
      </section>
    </>
  );
};

export default Exports;
