import { Alert, Button, Skeleton, Table } from "antd";
import MerchTop from "../../../components/spct/merch/MerchTop";
import {
  ItemsCell, ManageButton, OrderCell, OrderToolbar, PAGE_SIZES, PaymentCell, PickupCell, showTotal,
} from "../../../components/spct/merch/OrderTableParts";
import { ORDER_FILTERS, useOrderListHook } from "../../../hook/spct/merch.orders.hook";
import type { IOrderRow } from "../../../models/data/spct/spct.merch.response";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as registrant from "../../../styles/registrant/registrant.css";
import * as merch from "../../../styles/spct/merch.css";
import { formatCentavos } from "../../../utils/format.utils";
import { formatPht } from "../../../utils/spct.merch.utils";

const ALL = ORDER_FILTERS.map((f) => f.value);

/** Merchandise · Orders: every order, newest first, each opening in the order drawer. */
const MerchOrders = () => {
  const h = useOrderListHook({ allowed: ALL });

  return (
    <>
      <MerchTop />

      {h.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={h.error}
          action={<Button size="small" onClick={h.refetch}>Try again</Button>}
        />
      )}

      <section className={`${card} ${cms.tableCard}`} aria-label="Orders">
        <OrderToolbar {...h} statusOptions={ORDER_FILTERS} statusPlaceholder="Status: All" />

        {h.isFirstLoad ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 8 }} />
          </div>
        ) : (
          <Table<IOrderRow>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            scroll={{ x: 1080 }}
            rowClassName={() => registrant.clickableRow}
            onRow={(row) => ({ onClick: () => h.open(row.id) })}
            onChange={h.onTableChange}
            locale={{
              emptyText: h.isFiltered ? (
                <span>
                  No orders match these filters.{" "}
                  <Button type="link" onClick={h.clearFilters}>
                    Clear filters
                  </Button>
                </span>
              ) : (
                "No orders yet. Use New order, or scan a pass above."
              ),
            }}
            pagination={{
              current: h.page,
              pageSize: h.pageSize,
              total: h.total,
              showSizeChanger: true,
              pageSizeOptions: PAGE_SIZES,
              showTotal,
            }}
            columns={[
              {
                title: "Order",
                key: "number",
                sorter: true,
                sortOrder: h.sortOrder("number"),
                render: (_, row) => <OrderCell row={row} onOpen={h.open} />,
              },
              { title: "Items", key: "items", render: (_, row) => <ItemsCell row={row} /> },
              {
                title: "Amount",
                key: "total",
                width: 120,
                sorter: true,
                sortOrder: h.sortOrder("total"),
                render: (_, row) => <span className={merch.money}>{formatCentavos(row.total)}</span>,
              },
              { title: "Payment", key: "payment", width: 210, render: (_, row) => <PaymentCell row={row} /> },
              { title: "Pickup", key: "pickup", width: 170, render: (_, row) => <PickupCell row={row} /> },
              {
                title: "Ordered · PHT",
                key: "created",
                width: 180,
                sorter: true,
                sortOrder: h.sortOrder("created"),
                render: (_, row) => <span className={merch.nowrap}>{formatPht(row.createdAt)}</span>,
              },
              { title: "", key: "manage", width: 56, render: (_, row) => <ManageButton row={row} onOpen={h.open} /> },
            ]}
          />
        )}
      </section>
    </>
  );
};

export default MerchOrders;
