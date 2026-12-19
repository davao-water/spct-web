import { Button, Input, Select, Tooltip } from "antd";
import { LuSearch, LuSquarePen } from "react-icons/lu";
import StatusPill from "../../common/status/StatusPill";
import type { OrderStatusFilter } from "../../../models/data/spct/spct.merch.request";
import type { IOrderRow } from "../../../models/data/spct/spct.merch.response";
import * as cms from "../../../styles/cms/cms.css";
import * as merch from "../../../styles/spct/merch.css";
import { formatCount } from "../../../utils/format.utils";
import { PAYMENT_PILL, PICKUP_PILL, formatPht } from "../../../utils/spct.merch.utils";

/** The order number with the buyer under it. */
export const OrderCell = ({ row, onOpen }: { row: IOrderRow; onOpen: (id: string) => void }) => (
  <span className={merch.cellStack}>
    <a
      className={merch.cellMain}
      href={`#${row.id}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onOpen(row.id);
      }}
    >
      {row.number}
    </a>
    <span className={merch.cellSub}>
      {row.attendee.name} · {row.attendee.batch}
    </span>
  </span>
);

/** The first line, then how much is in the order. */
export const ItemsCell = ({ row }: { row: IOrderRow }) => {
  const units = row.lines.reduce((n, l) => n + l.quantity, 0);
  return (
    <span className={merch.cellStack}>
      <span>
        {row.lines[0]?.label ?? "—"}
        {row.lines.length > 1 ? ` +${row.lines.length - 1} more` : ""}
      </span>
      <span className={merch.cellSub}>
        {formatCount(units)} unit{units === 1 ? "" : "s"} · {row.lines.length} line{row.lines.length === 1 ? "" : "s"}
      </span>
    </span>
  );
};

export const PaymentCell = ({ row, withWho = true }: { row: IOrderRow; withWho?: boolean }) => (
  <span className={merch.cellStack}>
    <span>
      <StatusPill tone={PAYMENT_PILL[row.payment].tone}>{PAYMENT_PILL[row.payment].label}</StatusPill>
    </span>
    {withWho && row.paidAt && (
      <span className={merch.cellSub}>
        {row.receivedBy ?? "—"} · {formatPht(row.paidAt)}
      </span>
    )}
  </span>
);

export const PickupCell = ({ row }: { row: IOrderRow }) =>
  row.pickup ? (
    <StatusPill tone={PICKUP_PILL[row.pickup].tone}>{PICKUP_PILL[row.pickup].label}</StatusPill>
  ) : (
    <span className={cms.muted}>—</span>
  );

export const ManageButton = ({ row, onOpen }: { row: IOrderRow; onOpen: (id: string) => void }) => (
  <Tooltip title={`Manage ${row.number} for ${row.attendee.name}`}>
    <Button
      type="text"
      icon={<LuSquarePen />}
      aria-label={`Manage ${row.number} for ${row.attendee.name}`}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(row.id);
      }}
    />
  </Tooltip>
);

type IToolbarProps = {
  searchInput: string;
  setSearchInput: (v: string) => void;
  batch?: number;
  setBatch: (v?: number) => void;
  batchOptions: { value: number; label: string }[];
  status?: OrderStatusFilter;
  setStatus: (v?: OrderStatusFilter) => void;
  statusOptions: { value: OrderStatusFilter; label: string }[];
  statusPlaceholder: string;
  isFiltered: boolean;
  clearFilters: () => void;
};

/** Search, batch and status above an order table. */
export const OrderToolbar = (p: IToolbarProps) => (
  <div className={cms.toolbar}>
    <Input
      allowClear
      prefix={<LuSearch aria-hidden />}
      placeholder="Order number or name"
      aria-label="Search orders"
      value={p.searchInput}
      onChange={(e) => p.setSearchInput(e.target.value)}
      style={{ width: 280 }}
    />
    <Select
      allowClear
      showSearch
      placeholder="Batch: All"
      aria-label="Batch"
      value={p.batch}
      onChange={p.setBatch}
      options={p.batchOptions}
      optionFilterProp="label"
      style={{ width: 140 }}
    />
    <Select
      allowClear
      placeholder={p.statusPlaceholder}
      aria-label="Status"
      value={p.status}
      onChange={p.setStatus}
      options={p.statusOptions}
      style={{ width: 230 }}
    />
    <span className={cms.spacer} />
    {p.isFiltered && (
      <Button type="link" onClick={p.clearFilters}>
        Clear filters
      </Button>
    )}
  </div>
);

export const PAGE_SIZES = [10, 20, 50, 100];

export const showTotal = (total: number, [first, last]: [number, number]) =>
  `Showing ${formatCount(first)}–${formatCount(last)} of ${formatCount(total)}`;
