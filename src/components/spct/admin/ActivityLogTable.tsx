import { Button, Table } from "antd";
import type { SorterResult } from "antd/es/table/interface";
import type { AuditSort } from "../../../models/data/spct/spct.audit.request";
import type { IAuditEntry } from "../../../models/data/spct/spct.audit.response";
import * as styles from "../../../styles/spct/settings.css";
import { formatPht } from "../../../utils/spct.merch.utils";

type IProps = {
  rows: IAuditEntry[];
  total: number;
  loading: boolean;
  page: number;
  pageSize: number;
  sort?: AuditSort;
  direction?: "asc" | "desc";
  isFiltered: boolean;
  onSort: (sort?: AuditSort, direction?: "asc" | "desc") => void;
  onPage: (page: number, size: number) => void;
  onClear: () => void;
};

const COLUMNS: { key: AuditSort; title: string }[] = [
  { key: "time", title: "Date & time (PHT)" },
  { key: "user", title: "User" },
  { key: "activity", title: "Activity" },
  { key: "record", title: "Record" },
  { key: "reason", title: "Reason" },
];

/**
 * One page of the log from the server. Sorting and paging go back to the server; with no sort
 * chosen it lists the newest first, shown as such on the time column.
 */
const ActivityLogTable = (p: IProps) => {
  const sort = p.sort ?? "time";
  const direction = p.sort ? p.direction : "desc";

  return (
    <Table<IAuditEntry>
      rowKey="id"
      size="middle"
      loading={p.loading}
      dataSource={p.rows}
      scroll={{ x: 820 }}
      onChange={(_, __, sorter, extra) => {
        if (extra.action !== "sort") return;
        const s = (Array.isArray(sorter) ? sorter[0] : sorter) as SorterResult<IAuditEntry>;
        p.onSort(s?.order ? (String(s.columnKey) as AuditSort) : undefined, s?.order === "descend" ? "desc" : "asc");
      }}
      pagination={{
        current: p.page,
        pageSize: p.pageSize,
        total: p.total,
        showSizeChanger: true,
        pageSizeOptions: [10, 20, 50, 100],
        hideOnSinglePage: p.total <= 10,
        showTotal: (n, [a, b]) => `${a}–${b} of ${n}`,
        onChange: p.onPage,
      }}
      locale={{
        emptyText: p.isFiltered ? (
          <span>
            No activity matches these filters.{" "}
            <Button type="link" onClick={p.onClear}>
              Reset filters
            </Button>
          </span>
        ) : (
          "No activity recorded yet. Every change staff make appears here."
        ),
      }}
      columns={COLUMNS.map((c) => ({
        key: c.key,
        dataIndex: c.key,
        title: c.title,
        sorter: true,
        // Never back to "unsorted": the server's default is the time column, newest first.
        sortDirections: ["ascend", "descend", "ascend"],
        sortOrder: sort === c.key ? (direction === "desc" ? ("descend" as const) : ("ascend" as const)) : null,
        width: c.key === "time" ? 190 : undefined,
        render: (value: string) =>
          c.key === "time" ? (
            <span className={styles.logTime}>{formatPht(value)}</span>
          ) : (
            <span className={styles.logWrap}>{value || "—"}</span>
          ),
      }))}
    />
  );
};

export default ActivityLogTable;
