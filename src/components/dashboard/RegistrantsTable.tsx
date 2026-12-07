import {
  Alert,
  Avatar,
  Button,
  Dropdown,
  Input,
  Pagination,
  Segmented,
  Table,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  LuColumns3,
  LuCopy,
  LuDownload,
  LuEllipsis,
  LuEye,
  LuPlus,
  LuSearch,
  LuX,
} from "react-icons/lu";
import { RegistrantStatusEnum } from "../../enums/registrant.status.enum";
import {
  OPTIONAL_COLUMNS,
  PAGE_SIZES,
  type IDashboardHook,
  type IStatusFilter,
} from "../../hook/dashboard/dashboard.hook";
import type { IRegistrantListItemResponse } from "../../models/data/registrant/registrant.response";
import { card } from "../../styles/common/surface.css";
import * as styles from "../../styles/dashboard/dashboard.css";
import {
  formatClock,
  formatCount,
  formatPeso,
  formatWhen,
  nameInitials,
} from "../../utils/format.utils";
import { REGISTRANT_STATUS } from "../../utils/registrant.status.utils";
import StatusPill from "../common/status/StatusPill";

const STATUS_FILTERS: { value: IStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: RegistrantStatusEnum.PendingVerification, label: "Pending Verification" },
  { value: RegistrantStatusEnum.Verified, label: "Verified" },
  { value: RegistrantStatusEnum.CheckedIn, label: "Checked-In" },
  { value: RegistrantStatusEnum.Rejected, label: "Rejected" },
];

/** What changed last, in the terms that matter for the row's status. */
const lastUpdate = (row: IRegistrantListItemResponse) => {
  if (row.status === RegistrantStatusEnum.CheckedIn && row.gate)
    return `${formatClock(row.updatedAt)} · ${row.gate}`;
  if (row.status === RegistrantStatusEnum.Rejected && row.note) return row.note;
  return formatWhen(row.updatedAt);
};

type IProps = { h: IDashboardHook };

/** The dashboard's registrants table: filters above, rows, paging below. */
const RegistrantsTable = ({ h }: IProps) => {
  const columns: ColumnsType<IRegistrantListItemResponse> = [
    {
      key: "registrant",
      title: "Registrant",
      render: (_, row) => (
        <span className={styles.person}>
          <Avatar size={30} className={styles.personAvatar}>
            {nameInitials(row.fullName)}
          </Avatar>
          <span className={styles.personText}>
            <a
              className={styles.personName}
              href="#"
              onClick={(e) => {
                e.preventDefault();
                h.viewRegistrant(row.id);
              }}
            >
              {row.fullName}
            </a>
            <span className={styles.personRef}>{row.referenceNo}</span>
          </span>
        </span>
      ),
    },
    { key: "batch", title: "Batch", dataIndex: "batch" },
    {
      key: "type",
      title: "Type",
      dataIndex: "type",
      render: (type: string) => <span className={styles.muted}>{type}</span>,
    },
    { key: "method", title: "Method", dataIndex: "method" },
    {
      key: "amount",
      title: "Amount",
      dataIndex: "amount",
      align: "right",
      render: (amount: number) => <span className={styles.amount}>{formatPeso(amount)}</span>,
    },
    {
      key: "status",
      title: "Status",
      dataIndex: "status",
      render: (status: RegistrantStatusEnum) => (
        <StatusPill tone={REGISTRANT_STATUS[status].tone}>
          {REGISTRANT_STATUS[status].label}
        </StatusPill>
      ),
    },
    {
      key: "updatedAt",
      title: "Last update",
      render: (_, row) => (
        <span className={styles.muted} style={{ whiteSpace: "nowrap" }}>
          {lastUpdate(row)}
        </span>
      ),
    },
    {
      key: "actions",
      title: <span className={styles.visuallyHidden}>Actions</span>,
      align: "right",
      render: (_, row) => (
        <span className={styles.rowActions}>
          {row.proofId ? (
            <Button
              className={styles.reviewButton}
              icon={<LuEye />}
              onClick={() => h.openReview(row.proofId)}
            >
              Review
            </Button>
          ) : (
            <Button type="text" style={{ height: 28 }} onClick={() => h.viewRegistrant(row.id)}>
              View
            </Button>
          )}
          <Dropdown
            trigger={["click"]}
            placement="bottomRight"
            menu={{
              items: [
                { key: "view", icon: <LuEye />, label: "View details", onClick: () => h.viewRegistrant(row.id) },
                { key: "copy", icon: <LuCopy />, label: "Copy reference no.", onClick: () => h.copyReference(row) },
              ],
            }}
          >
            <Button
              type="text"
              style={{ width: 28, height: 28 }}
              icon={<LuEllipsis />}
              aria-label={`More actions for ${row.fullName}`}
            />
          </Dropdown>
        </span>
      ),
    },
  ];

  const visible = columns.filter(
    (column) =>
      !OPTIONAL_COLUMNS.some((c) => c.key === column.key) ||
      h.visibleColumns.includes(column.key as (typeof h.visibleColumns)[number]),
  );

  const batchLabel = h.batches.length ? ` in Batch ${h.batches.join(", ")}` : "";

  return (
    <section className={`${card} ${styles.tableCard}`} aria-label="Registrants">
      <div className={styles.toolbar}>
        <div className={styles.statusFilter}>
          <Segmented<IStatusFilter>
            value={h.status}
            onChange={h.setStatus}
            options={STATUS_FILTERS.map(({ value, label }) => ({
              value,
              label: (
                <>
                  {label}
                  {h.counts && (
                    <span className={styles.statusCount}>
                      {formatCount(value === "all" ? h.counts.all : h.counts[value])}
                    </span>
                  )}
                </>
              ),
            }))}
          />
        </div>
        <div className={styles.toolbarSpacer} />
        <Input
          className={styles.tableSearch}
          allowClear
          prefix={<LuSearch aria-hidden />}
          placeholder="Name, ID or reference"
          aria-label="Search this table"
          value={h.searchInput}
          onChange={(e) => h.setSearchInput(e.target.value)}
        />
        <Dropdown
          trigger={["click"]}
          menu={{
            items: OPTIONAL_COLUMNS.map((c) => ({ key: c.key, label: c.label })),
            selectable: true,
            multiple: true,
            selectedKeys: h.visibleColumns,
            onSelect: ({ key }) => h.toggleColumn(key as (typeof h.visibleColumns)[number]),
            onDeselect: ({ key }) => h.toggleColumn(key as (typeof h.visibleColumns)[number]),
          }}
        >
          <Button icon={<LuColumns3 />}>Columns</Button>
        </Dropdown>
        <Button icon={<LuDownload />} onClick={h.goToExports}>
          Export
        </Button>
        <Button type="primary" icon={<LuPlus />} onClick={h.addRegistrant}>
          Add registrant
        </Button>
      </div>

      <div className={styles.filterRow}>
        <span className={styles.filterLabel}>Batch</span>
        {h.batches.map((batch) => (
          <span key={batch} className={styles.chip}>
            <span className={styles.chipDiamond} aria-hidden />
            Batch {batch}
            <button
              type="button"
              className={styles.chipRemove}
              aria-label={`Remove Batch ${batch} filter`}
              onClick={() => h.removeBatch(batch)}
            >
              <LuX size={12} aria-hidden />
            </button>
          </span>
        ))}
        <Dropdown
          trigger={["click"]}
          menu={{
            items: h.batchOptions.map((b) => ({
              key: String(b.batch),
              label: `Batch ${b.batch} · ${formatCount(b.registrants)}`,
            })),
            onClick: ({ key }) => h.addBatch(Number(key)),
            style: { maxHeight: 320, overflowY: "auto" },
          }}
          disabled={h.batchOptions.length === 0}
        >
          <Button type="text" size="small" icon={<LuPlus />} className={styles.muted}>
            Add batch
          </Button>
        </Dropdown>
        <div className={styles.toolbarSpacer} />
        {h.selected.length > 0 && (
          <>
            <span className={styles.muted}>{formatCount(h.selected.length)} selected</span>
            <Dropdown
              trigger={["click"]}
              menu={{
                items: [
                  { key: "copy", icon: <LuCopy />, label: "Copy reference numbers", onClick: h.copyReferences },
                  { key: "clear", icon: <LuX />, label: "Clear selection", onClick: () => h.setSelected([]) },
                ],
              }}
            >
              <Button size="small">Bulk actions</Button>
            </Dropdown>
          </>
        )}
        {(h.batches.length > 0 || h.selected.length > 0) && (
          <button type="button" className={styles.linkButton} onClick={h.clearFilters}>
            Clear all
          </button>
        )}
      </div>

      {h.listError && (
        <Alert
          type="error"
          showIcon
          banner
          message={h.listError}
          action={<Button size="small" onClick={() => h.refetchList()}>Try again</Button>}
        />
      )}

      <Table<IRegistrantListItemResponse>
        rowKey="id"
        size="small"
        columns={visible}
        dataSource={h.rows}
        loading={h.isLoading || (h.isFetching && !h.rows.length)}
        pagination={false}
        scroll={{ x: 960 }}
        locale={{ emptyText: "No registrants match these filters." }}
        rowSelection={{
          preserveSelectedRowKeys: true,
          selectedRowKeys: h.selected.map((r) => r.id),
          onChange: (_, rows) => h.setSelected(rows.filter(Boolean)),
        }}
      />

      <div className={styles.footer}>
        <span>
          {h.total ? (
            <>
              Showing{" "}
              <strong className={styles.footerStrong}>
                {formatCount(h.firstRow)}–{formatCount(h.lastRow)}
              </strong>{" "}
              of {formatCount(h.total)}
              {batchLabel}
            </>
          ) : (
            "No rows"
          )}
        </span>
        <Pagination
          size="small"
          current={h.page}
          pageSize={h.pageSize}
          total={h.total}
          showSizeChanger
          pageSizeOptions={PAGE_SIZES}
          onChange={h.changePage}
          hideOnSinglePage={false}
        />
      </div>
    </section>
  );
};

export default RegistrantsTable;
