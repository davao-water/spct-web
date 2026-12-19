import { Alert, Button, Skeleton, Table } from "antd";
import MerchTop from "../../../components/spct/merch/MerchTop";
import {
  ItemsCell, ManageButton, OrderCell, OrderToolbar, PAGE_SIZES, PaymentCell, PickupCell, showTotal,
} from "../../../components/spct/merch/OrderTableParts";
import { RELEASE_FILTERS, useOrderListHook } from "../../../hook/spct/merch.orders.hook";
import { useStaffAccess } from "../../../hook/spct/staff.access.hook";
import type { IOrderRow } from "../../../models/data/spct/spct.merch.response";
import { useMerchDeskStore } from "../../../store/data/spct/merch.desk.store";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as registrant from "../../../styles/registrant/registrant.css";
import * as merch from "../../../styles/spct/merch.css";
import { formatCentavos } from "../../../utils/format.utils";

/** Merchandise · Releasing: paid orders, prepared and handed over at the pickup desk. */
const MerchReleasing = () => {
  const h = useOrderListHook({ allowed: RELEASE_FILTERS.map((f) => f.value), fallback: "paid" });
  const { can } = useStaffAccess();
  const openOrder = useMerchDeskStore((s) => s.openOrder);
  const canRelease = can("release");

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

      <section className={`${card} ${cms.tableCard}`} aria-label="Paid orders for pickup">
        <OrderToolbar {...h} statusOptions={RELEASE_FILTERS} statusPlaceholder="Paid orders: All" />

        {h.isFirstLoad ? (
          <div className={cms.cardBody}>
            <Skeleton active title={false} paragraph={{ rows: 8 }} />
          </div>
        ) : (
          <Table<IOrderRow>
            rowKey="id"
            loading={h.isFetching}
            dataSource={h.rows}
            scroll={{ x: 1000 }}
            rowClassName={() => registrant.clickableRow}
            onRow={(row) => ({ onClick: () => h.open(row.id) })}
            onChange={h.onTableChange}
            locale={{
              emptyText: h.isFiltered ? (
                <span>
                  No paid orders match these filters.{" "}
                  <Button type="link" onClick={h.clearFilters}>
                    Clear filters
                  </Button>
                </span>
              ) : (
                "No paid orders yet. Orders appear here once a cashier records the payment."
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
                width: 110,
                render: (_, row) => <span className={merch.money}>{formatCentavos(row.total)}</span>,
              },
              { title: "Payment", key: "payment", width: 210, render: (_, row) => <PaymentCell row={row} /> },
              { title: "Pickup", key: "pickup", width: 170, render: (_, row) => <PickupCell row={row} /> },
              {
                title: "Next step",
                key: "action",
                width: 200,
                render: (_, row) => {
                  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
                  if (!canRelease || row.payment !== "paid" || row.pickup === "claimed") return <ManageButton row={row} onOpen={h.open} />;
                  return row.ready ? (
                    <Button
                      size="small"
                      type="primary"
                      onClick={(e) => {
                        stop(e);
                        openOrder(row.id, "release");
                      }}
                    >
                      Release items
                    </Button>
                  ) : (
                    <Button
                      size="small"
                      onClick={(e) => {
                        stop(e);
                        openOrder(row.id, "ready");
                      }}
                    >
                      Mark ready
                    </Button>
                  );
                },
              },
            ]}
          />
        )}
      </section>
    </>
  );
};

export default MerchReleasing;
