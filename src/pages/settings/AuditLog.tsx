import { Alert, Button, Input, Select, Table } from "antd";
import dayjs from "dayjs";
import { LuDownload, LuSearch } from "react-icons/lu";
import { Link } from "react-router";
import PageHeader from "../../components/common/page/PageHeader";
import { AUDIT_RANGES, useAuditSettingsHook } from "../../hook/settings/audit.settings.hook";
import { auditActionLabel } from "../../hook/settings/settings.common.hook";
import type { IAuditLogItemResponse } from "../../models/data/settings/settings.response";
import { exportsPath } from "../../routes/common/main.route";
import * as cms from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/settings/settings.css";
import { getApiErrorMessage } from "../../utils/error.utils";

const dash = <span className={styles.dash}>—</span>;

/** Settings · Audit log: a read-only record of admin actions. */
const AuditLog = () => {
  const h = useAuditSettingsHook();

  return (
    <>
      <PageHeader
        subtitle="Read-only record of admin actions"
        actions={
          <Link to={exportsPath}>
            <Button icon={<LuDownload />}>Export</Button>
          </Link>
        }
      />

      <div className={cms.stack}>
        {h.error && (
          <Alert
            type="error"
            showIcon
            message={getApiErrorMessage(h.error, "The audit log didn’t load.")}
            action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
          />
        )}

        <section className={`${card} ${cms.tableCard}`} aria-label="Audit log">
          <div className={cms.toolbar}>
            <Input
              allowClear
              prefix={<LuSearch aria-hidden />}
              placeholder="Search action, user or record"
              aria-label="Search action, user or record"
              value={h.search}
              onChange={(e) => h.setSearch(e.target.value)}
              style={{ width: 280 }}
            />
            <span className={cms.spacer} />
            <Select
              prefix="User:"
              value={h.filters.staffId ?? ""}
              onChange={(v) => h.filter({ staffId: v || undefined })}
              options={h.staffOptions}
              popupMatchSelectWidth={false}
              style={{ minWidth: 130 }}
            />
            <Select
              prefix="Action:"
              value={h.filters.action ?? ""}
              onChange={(v) => h.filter({ action: v || undefined })}
              options={h.actionOptions}
              popupMatchSelectWidth={false}
              style={{ minWidth: 140 }}
            />
            <Select
              prefix="Record:"
              value={h.filters.recordType ?? ""}
              onChange={(v) => h.filter({ recordType: v || undefined })}
              options={h.recordOptions}
              popupMatchSelectWidth={false}
              style={{ minWidth: 140 }}
            />
            <Select
              prefix="Date:"
              value={h.filters.range}
              onChange={(range) => h.filter({ range })}
              options={AUDIT_RANGES}
              popupMatchSelectWidth={false}
              style={{ minWidth: 130 }}
            />
          </div>

          <Table<IAuditLogItemResponse>
            rowKey="id"
            loading={h.isLoading || h.isFetching}
            dataSource={h.items}
            pagination={false}
            scroll={{ x: 900 }}
            locale={{ emptyText: "No admin actions recorded yet." }}
            columns={[
              {
                title: "Time",
                dataIndex: "at",
                width: 190,
                render: (at: string) => <span style={{ whiteSpace: "nowrap" }}>{dayjs(at).format("D MMM YYYY, h:mm A")}</span>,
              },
              { title: "User", dataIndex: "staffName", width: 140, render: (v?: string) => v || dash },
              {
                title: "Action",
                key: "action",
                render: (_, row) => <span className={cms.strong}>{auditActionLabel(row.action, row.recordType)}</span>,
              },
              { title: "Record", dataIndex: "recordLabel", render: (v?: string) => v || dash },
              { title: "Details", dataIndex: "details", render: (v?: string) => v || dash },
            ]}
          />

          <div className={styles.pager}>
            <span>{h.showing}</span>
            <span className={styles.pagerButtons}>
              <Button size="small" onClick={h.previous} disabled={!h.hasPrevious}>
                Previous
              </Button>
              <Button size="small" onClick={h.next} disabled={!h.hasNext}>
                Next
              </Button>
            </span>
          </div>
        </section>
      </div>
    </>
  );
};

export default AuditLog;
