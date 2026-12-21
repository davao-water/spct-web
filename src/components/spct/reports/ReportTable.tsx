import { Button, Table } from "antd";
import type { SorterResult } from "antd/es/table/interface";
import StatusPill from "../../common/status/StatusPill";
import type { IReportColumn, IReportRow } from "../../../models/data/spct/spct.reports.response";
import * as styles from "../../../styles/spct/reports.css";
import { columnType, formatReportCell, formatReportMoney, isNumericColumn, statusTone } from "../../../utils/spct.reports.utils";

type IProps = {
  columns: IReportColumn[];
  rows: IReportRow[];
  total: number;
  totals: Record<string, number>;
  zone?: string;
  loading: boolean;
  page: number;
  pageSize: number;
  sort?: string;
  direction?: "asc" | "desc";
  isFiltered: boolean;
  onSort: (sort?: string, direction?: "asc" | "desc") => void;
  onPage: (page: number, size: number) => void;
  onClear: () => void;
};

/**
 * A report page from the server, its cells typed by the report's columns. Sorting and paging go
 * back to the server, which sorts every filtered row; the totals row sums every filtered row too.
 */
const ReportTable = (p: IProps) => {
  const hasTotals = Object.keys(p.totals).length > 0;

  return (
    <Table<IReportRow>
      rowKey="id"
      size="middle"
      loading={p.loading}
      dataSource={p.rows}
      scroll={{ x: Math.max(720, p.columns.length * 150) }}
      onChange={(_, __, sorter, extra) => {
        // Paging comes through pagination.onChange; only a sort click is handled here.
        if (extra.action !== "sort") return;
        const s = (Array.isArray(sorter) ? sorter[0] : sorter) as SorterResult<IReportRow>;
        const key = s?.order ? String(s.columnKey) : undefined;
        p.onSort(key, s?.order === "descend" ? "desc" : "asc");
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
            No rows match these filters.{" "}
            <Button type="link" onClick={p.onClear}>
              Reset filters
            </Button>
          </span>
        ) : (
          "Nothing to report yet."
        ),
      }}
      columns={p.columns.map((c) => {
        const type = columnType(c.key, c.type);
        const numeric = isNumericColumn(type);
        return {
          key: c.key,
          title: c.label,
          align: numeric ? ("right" as const) : undefined,
          sorter: true,
          sortOrder: p.sort === c.key ? (p.direction === "desc" ? ("descend" as const) : ("ascend" as const)) : null,
          render: (_: unknown, row: IReportRow) => {
            const text = formatReportCell(row[c.key], type, p.zone);
            if (c.key === "status" && text) return <StatusPill tone={statusTone(text)}>{text}</StatusPill>;
            return <span className={numeric || type === "time" ? styles.num : undefined}>{text}</span>;
          },
        };
      })}
      summary={
        hasTotals && p.rows.length > 0
          ? () => (
              <Table.Summary fixed="bottom">
                <Table.Summary.Row>
                  {p.columns.map((c, i) => (
                    <Table.Summary.Cell key={c.key} index={i} align={c.key in p.totals ? "right" : undefined}>
                      <span className={`${styles.totalCell} ${styles.num}`}>
                        {i === 0 ? `Total · ${p.total} ${p.total === 1 ? "row" : "rows"}` : c.key in p.totals ? formatReportMoney(p.totals[c.key]) : ""}
                      </span>
                    </Table.Summary.Cell>
                  ))}
                </Table.Summary.Row>
              </Table.Summary>
            )
          : undefined
      }
    />
  );
};

export default ReportTable;
